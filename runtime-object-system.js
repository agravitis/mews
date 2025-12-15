/**
 * Runtime Object System
 * A fully reflective, runtime-evaluated object system with traits, first-class attributes,
 * formulas, relations, and automatic trait application.
 */

class RuntimeObjectSystem {
  constructor() {
    this.objects = new Map(); // id -> object data
    this.predicates = []; // trait application rules
    this.lazyTraits = new Set(); // traits that should be evaluated lazily
    this.evaluationCache = new Map(); // cache for computed values
  }

  /**
   * Get or create an object by ID
   */
  getOrCreateObject(id) {
    if (!this.objects.has(id)) {
      this.objects.set(id, {
        id,
        traits: new Set(),
        attributes: new Map(), // default role
        roles: new Map() // role name -> Map of attributes
      });
    }
    return this.objects.get(id);
  }

  /**
   * Get an existing object (returns undefined if not exists)
   */
  getObject(id) {
    return this.objects.get(id);
  }

  /**
   * Add a trait to an object
   */
  addTrait(objectId, traitId) {
    const obj = this.getOrCreateObject(objectId);
    obj.traits.add(traitId);
  }

  /**
   * Check if an object has a trait
   */
  hasTrait(objectId, traitId) {
    const obj = this.getObject(objectId);
    if (!obj) return false;

    // Check directly assigned traits
    if (obj.traits.has(traitId)) return true;

    // Check lazy traits via predicates
    if (this.lazyTraits.has(traitId)) {
      return this.evaluatePredicatesForTrait(objectId, traitId);
    }

    return false;
  }

  /**
   * Evaluate predicates to see if an object should have a trait
   */
  evaluatePredicatesForTrait(objectId, traitId) {
    for (const predicate of this.predicates) {
      if (predicate.trait === traitId) {
        if (this.evaluateCondition(objectId, predicate.condition)) {
          return true;
        }
      }
    }
    return false;
  }

  /**
   * Set an attribute value on an object
   */
  setValue(objectId, attributeId, value, role = 'default') {
    const obj = this.getOrCreateObject(objectId);

    if (role === 'default') {
      obj.attributes.set(attributeId, value);
    } else {
      if (!obj.roles.has(role)) {
        obj.roles.set(role, new Map());
      }
      obj.roles.get(role).set(attributeId, value);
    }

    // Clear evaluation cache for this object
    this.clearCacheForObject(objectId);

    // Handle bidirectional relations
    this.handleBidirectionalRelation(objectId, attributeId, value, role);

    // Check trait predicates (for eager traits)
    this.checkTraitPredicates(objectId);
  }

  /**
   * Get an attribute value from an object (with runtime evaluation)
   */
  getValue(objectId, attributeId, role = 'default', context = {}) {
    const obj = this.getObject(objectId);
    if (!obj) return undefined;

    // Check cache
    const cacheKey = `${objectId}:${attributeId}:${role}`;
    if (this.evaluationCache.has(cacheKey)) {
      return this.evaluationCache.get(cacheKey);
    }

    // Get value from appropriate role
    let value;
    if (role === 'default') {
      value = obj.attributes.get(attributeId);
    } else {
      const roleMap = obj.roles.get(role);
      value = roleMap ? roleMap.get(attributeId) : undefined;
    }

    if (!value) return undefined;

    // If it's a computed value, evaluate it
    if (value.type === 'computed') {
      const evaluated = this.evaluateComputed(objectId, value, context);
      this.evaluationCache.set(cacheKey, evaluated);
      return evaluated;
    }

    // If it's a reference, return the target ID (or resolve it)
    if (value.type === 'ref') {
      return value.target;
    }

    // If it's a primitive, return the value
    if (value.type === 'primitive') {
      return value.value;
    }

    return value;
  }

  /**
   * Evaluate a computed value (formula or path)
   */
  evaluateComputed(objectId, computedSpec, context = {}) {
    const { operation, operands, start, steps, path } = computedSpec;

    // Handle path traversal
    if (operation === 'path' || steps) {
      return this.evaluatePath(start || objectId, steps || path, context);
    }

    // Handle arithmetic operations
    if (operation === 'sum') {
      return operands.reduce((acc, operand) => {
        const val = this.evaluateOperand(objectId, operand, context);
        return acc + (typeof val === 'number' ? val : 0);
      }, 0);
    }

    if (operation === 'product') {
      return operands.reduce((acc, operand) => {
        const val = this.evaluateOperand(objectId, operand, context);
        return acc * (typeof val === 'number' ? val : 1);
      }, 1);
    }

    if (operation === 'difference') {
      const vals = operands.map(op => this.evaluateOperand(objectId, op, context));
      return vals[0] - vals[1];
    }

    // Handle collection operations
    if (operation === 'count') {
      const val = this.evaluateOperand(objectId, operands[0], context);
      if (Array.isArray(val)) return val.length;
      return 0;
    }

    if (operation === 'filter') {
      const collection = this.evaluateOperand(objectId, operands[0], context);
      if (!Array.isArray(collection)) return [];

      return collection.filter(itemId => {
        return this.evaluateCondition(itemId, computedSpec.condition, context);
      });
    }

    return undefined;
  }

  /**
   * Evaluate an operand (can be a value, path, or reference)
   */
  evaluateOperand(contextObjectId, operand, context) {
    if (!operand) return undefined;

    if (operand.type === 'primitive') {
      return operand.value;
    }

    if (operand.type === 'ref') {
      return operand.target;
    }

    if (operand.type === 'path') {
      const start = operand.start === 'self' ? contextObjectId : operand.start;
      return this.evaluatePath(start, operand.steps, context);
    }

    if (operand.type === 'computed') {
      return this.evaluateComputed(contextObjectId, operand, context);
    }

    return operand;
  }

  /**
   * Evaluate a path (traverse attributes)
   */
  evaluatePath(startObjectId, steps, context = {}) {
    if (!steps || steps.length === 0) return startObjectId;

    let current = startObjectId;

    for (const step of steps) {
      if (current === undefined || current === null) return undefined;

      // Handle array access
      if (Array.isArray(current)) {
        const results = [];
        for (const itemId of current) {
          const val = this.getValue(itemId, step, 'default', context);
          if (val !== undefined) results.push(val);
        }
        current = results.flat();
      } else {
        current = this.getValue(current, step, 'default', context);
      }
    }

    return current;
  }

  /**
   * Handle bidirectional relations
   */
  handleBidirectionalRelation(objectId, attributeId, value, role) {
    const attrObj = this.getObject(attributeId);
    if (!attrObj) return;

    const inverseAttrValue = attrObj.attributes.get('bidirectional');
    if (!inverseAttrValue || inverseAttrValue.type !== 'ref') return;

    const inverseAttrId = inverseAttrValue.target;
    if (!inverseAttrId) return;

    // Set the inverse relation
    if (value && value.type === 'ref') {
      const targetId = value.target;
      const targetObj = this.getOrCreateObject(targetId);

      // Check if inverse already exists
      const existingInverse = targetObj.attributes.get(inverseAttrId);

      if (!existingInverse) {
        // Single reference - set directly
        targetObj.attributes.set(inverseAttrId, {
          type: 'ref',
          target: objectId
        });
      } else if (existingInverse.type === 'collection') {
        // Collection - add to it
        if (!existingInverse.items.includes(objectId)) {
          existingInverse.items.push(objectId);
        }
      } else {
        // Convert to collection
        targetObj.attributes.set(inverseAttrId, {
          type: 'collection',
          items: [existingInverse.target || existingInverse, objectId]
        });
      }
    } else if (value && value.type === 'collection') {
      // Handle collection of references
      for (const targetId of value.items) {
        const targetObj = this.getOrCreateObject(targetId);
        const existingInverse = targetObj.attributes.get(inverseAttrId);

        if (!existingInverse) {
          targetObj.attributes.set(inverseAttrId, {
            type: 'ref',
            target: objectId
          });
        } else if (existingInverse.type === 'collection') {
          if (!existingInverse.items.includes(objectId)) {
            existingInverse.items.push(objectId);
          }
        } else {
          targetObj.attributes.set(inverseAttrId, {
            type: 'collection',
            items: [existingInverse.target || existingInverse, objectId]
          });
        }
      }
    }
  }

  /**
   * Check trait predicates for an object
   */
  checkTraitPredicates(objectId) {
    for (const predicate of this.predicates) {
      // Skip lazy traits
      if (this.lazyTraits.has(predicate.trait)) continue;

      if (this.evaluateCondition(objectId, predicate.condition)) {
        this.addTrait(objectId, predicate.trait);
      }
    }
  }

  /**
   * Evaluate a condition
   */
  evaluateCondition(objectId, condition, context = {}) {
    if (!condition) return false;

    const obj = this.getObject(objectId);
    if (!obj) return false;

    switch (condition.type) {
      case 'hasAttribute':
        return obj.attributes.has(condition.attribute);

      case 'hasTrait':
        return this.hasTrait(objectId, condition.trait);

      case 'attributeEquals':
        const val = this.getValue(objectId, condition.attribute);
        return val === condition.value;

      case 'attributePath': {
        const pathValue = this.evaluatePath(objectId, condition.path, context);

        if (condition.check === 'notEmpty') {
          if (Array.isArray(pathValue)) return pathValue.length > 0;
          return pathValue !== undefined && pathValue !== null;
        }

        if (condition.check === 'exists') {
          return pathValue !== undefined && pathValue !== null;
        }

        return false;
      }

      case 'and':
        return condition.conditions.every(c => this.evaluateCondition(objectId, c, context));

      case 'or':
        return condition.conditions.some(c => this.evaluateCondition(objectId, c, context));

      case 'not':
        return !this.evaluateCondition(objectId, condition.condition, context);

      default:
        return false;
    }
  }

  /**
   * Add a predicate for automatic trait application
   */
  addPredicate(predicate) {
    this.predicates.push(predicate);
  }

  /**
   * Mark a trait as lazy (evaluated on demand)
   */
  setTraitLazy(traitId) {
    this.lazyTraits.add(traitId);
  }

  /**
   * Query objects matching criteria
   */
  query(queryDef) {
    const results = [];

    for (const [id, obj] of this.objects) {
      if (this.matchesQuery(id, queryDef)) {
        results.push(id);
      }
    }

    return results;
  }

  /**
   * Check if an object matches a query
   */
  matchesQuery(objectId, queryDef) {
    // Check trait requirement
    if (queryDef.hasTrait) {
      if (!this.hasTrait(objectId, queryDef.hasTrait)) {
        return false;
      }
    }

    // Check condition
    if (queryDef.condition) {
      if (!this.evaluateCondition(objectId, queryDef.condition)) {
        return false;
      }
    }

    return true;
  }

  /**
   * Get all objects with a specific trait
   */
  getObjectsWithTrait(traitId) {
    return this.query({ hasTrait: traitId });
  }

  /**
   * Clear evaluation cache for an object
   */
  clearCacheForObject(objectId) {
    const keysToDelete = [];
    for (const key of this.evaluationCache.keys()) {
      if (key.startsWith(`${objectId}:`)) {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach(key => this.evaluationCache.delete(key));
  }

  /**
   * Clear all evaluation caches
   */
  clearAllCaches() {
    this.evaluationCache.clear();
  }

  /**
   * Load system from JSON
   */
  loadFromJSON(json) {
    // Clear existing state
    this.objects.clear();
    this.predicates = [];
    this.lazyTraits.clear();
    this.evaluationCache.clear();

    // Load objects
    if (json.objects) {
      for (const objDef of json.objects) {
        const obj = this.getOrCreateObject(objDef.id);

        // Load traits
        if (objDef.traits) {
          objDef.traits.forEach(traitId => obj.traits.add(traitId));
        }

        // Load attributes
        if (objDef.attributes) {
          for (const [attrId, value] of Object.entries(objDef.attributes)) {
            obj.attributes.set(attrId, value);
          }
        }

        // Load roles
        if (objDef.roles) {
          for (const [roleName, roleAttrs] of Object.entries(objDef.roles)) {
            const roleMap = new Map();
            for (const [attrId, value] of Object.entries(roleAttrs)) {
              roleMap.set(attrId, value);
            }
            obj.roles.set(roleName, roleMap);
          }
        }
      }
    }

    // Load predicates
    if (json.predicates) {
      this.predicates = json.predicates;
    }

    // Load lazy traits
    if (json.lazyTraits) {
      json.lazyTraits.forEach(traitId => this.lazyTraits.add(traitId));
    }

    // Apply eager predicates to all objects
    for (const [id] of this.objects) {
      this.checkTraitPredicates(id);
    }
  }

  /**
   * Export system to JSON
   */
  toJSON() {
    const objects = [];

    for (const [id, obj] of this.objects) {
      const objDef = {
        id,
        traits: Array.from(obj.traits),
        attributes: Object.fromEntries(obj.attributes),
      };

      if (obj.roles.size > 0) {
        objDef.roles = {};
        for (const [roleName, roleMap] of obj.roles) {
          objDef.roles[roleName] = Object.fromEntries(roleMap);
        }
      }

      objects.push(objDef);
    }

    return {
      objects,
      predicates: this.predicates,
      lazyTraits: Array.from(this.lazyTraits)
    };
  }

  /**
   * Get all attributes of an object (including from roles)
   */
  getAllAttributes(objectId, role = 'default') {
    const obj = this.getObject(objectId);
    if (!obj) return new Map();

    if (role === 'default') {
      return new Map(obj.attributes);
    }

    const roleMap = obj.roles.get(role);
    return roleMap ? new Map(roleMap) : new Map();
  }

  /**
   * Get all objects
   */
  getAllObjects() {
    return Array.from(this.objects.keys());
  }

  /**
   * Debug: Print object details
   */
  debugObject(objectId) {
    const obj = this.getObject(objectId);
    if (!obj) {
      console.log(`Object ${objectId} not found`);
      return;
    }

    console.log(`\nObject: ${objectId}`);
    console.log(`Traits: ${Array.from(obj.traits).join(', ')}`);
    console.log(`Attributes:`);
    for (const [attrId, value] of obj.attributes) {
      console.log(`  ${attrId}: ${JSON.stringify(value)}`);
    }

    if (obj.roles.size > 0) {
      console.log(`Roles:`);
      for (const [roleName, roleMap] of obj.roles) {
        console.log(`  ${roleName}:`);
        for (const [attrId, value] of roleMap) {
          console.log(`    ${attrId}: ${JSON.stringify(value)}`);
        }
      }
    }
  }
}

// Export for use in Node.js or browser
if (typeof module !== 'undefined' && module.exports) {
  module.exports = RuntimeObjectSystem;
}
