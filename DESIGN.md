# Runtime Object System Design

## Overview
A fully reflective, runtime-evaluated object system where everything is represented as objects and can be serialized/deserialized from JSON without loss.

## Core Principles

1. **Everything is an Object**: Traits, attributes, formulas, paths - all are objects
2. **Runtime Evaluation**: No fixed behavior at instantiation time
3. **First-Class Attributes**: Attributes are objects that can have their own attributes
4. **Declarative JSON**: Complete system state can be saved/loaded from JSON
5. **Lazy Evaluation**: Traits can be applied lazily to handle infinite sets

## Architecture Components

### 1. Objects
Every entity has:
- `id`: Unique identifier (string)
- `traits`: Set of trait IDs
- `attributes`: Map of attribute ID -> value (default role)
- `roles`: Map of role name -> Map of attribute ID -> value

### 2. Traits
Traits define shared behavior:
- Are themselves objects
- Can specify attribute definitions
- Can have predicates for automatic application
- Can be marked as lazy

### 3. Attributes (First-Class)
Attributes are objects with the "Attribute" trait:
- `typeConstraint`: Trait ID(s) that values must have
- `primitiveType`: String specifying primitive type
- `bidirectional`: ID of inverse attribute (for relations)
- `computed`: Formula or path specification

### 4. Values
Values can be:
- **Primitive**: `{type: "primitive", value: ...}`
- **Reference**: `{type: "ref", target: objectId}`
- **Computed**: `{type: "computed", spec: formulaOrPathObject}`

### 5. Formulas
Formulas compute values:
- `operation`: "sum", "product", "path", "filter", etc.
- `operands`: Array of references to attributes/values
- Evaluated at runtime each time accessed

### 6. Relations
Bidirectional relationships:
- Defined via `bidirectional` attribute property
- Automatically maintain consistency
- Support one-to-one, one-to-many, many-to-many

### 7. Predicates
Rules for automatic trait application:
- `condition`: Specification of what to check
- `traitId`: Trait to apply when condition is met
- Checked whenever attributes change

### 8. Roles
Namespaces for attributes:
- Prevent attribute name conflicts
- Same attribute can have different values in different roles
- Default role used when unspecified

### 9. Query System
Declarative queries:
- Filter by trait presence
- Check attribute values
- Traverse relationships
- Support complex predicates

## JSON Structure

The JSON representation uses flat structure with ID references:

```json
{
  "objects": [
    {
      "id": "obj1",
      "traits": ["Trait1", "Trait2"],
      "attributes": {
        "attr1": {"type": "primitive", "value": 42},
        "attr2": {"type": "ref", "target": "obj2"}
      },
      "roles": {
        "role1": {
          "attr3": {"type": "primitive", "value": "hello"}
        }
      }
    }
  ],
  "predicates": [
    {
      "condition": {"hasAttribute": "humanName"},
      "trait": "Person"
    }
  ]
}
```

## Key Features

### Computed Values via Paths
```json
{
  "type": "computed",
  "operation": "path",
  "start": "obj1",
  "steps": ["attr1", "attr2"]
}
```

### Formulas
```json
{
  "type": "computed",
  "operation": "sum",
  "operands": [
    {"type": "path", "start": "self", "steps": ["attr1"]},
    {"type": "path", "start": "self", "steps": ["attr2"]}
  ]
}
```

### Bidirectional Relations
```json
{
  "id": "hasChild",
  "traits": ["Attribute"],
  "attributes": {
    "bidirectional": {"type": "ref", "target": "hasParent"}
  }
}
```

### Trait Predicates
```json
{
  "condition": {
    "type": "and",
    "conditions": [
      {"type": "hasAttribute", "attribute": "sibling"},
      {"type": "attributePath", "path": ["sibling", "children"], "check": "notEmpty"}
    ]
  },
  "trait": "Uncle"
}
```

## Use Cases

1. **Family Tree**: Complex relationships with automatic role inference (uncle, cousin, etc.)
2. **Physics Calculations**: Units, formulas, conversions, dimensional analysis
3. **Business Logic**: Accounts, transactions, computed balances, derived classifications
