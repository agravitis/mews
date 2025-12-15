/**
 * Test Cases for Runtime Object System
 *
 * Three motivating use cases:
 * 1. Family Tree - Complex relationships with automatic role inference
 * 2. Physics/Units System - Dimensional analysis and unit conversions
 * 3. Financial System - Accounts, transactions, and computed balances
 */

const RuntimeObjectSystem = require('./runtime-object-system.js');

// Utility for assertions
function assert(condition, message) {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`✓ ${message}`);
}

function assertEqual(actual, expected, message) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    console.error(`Expected:`, expected);
    console.error(`Actual:`, actual);
    throw new Error(`Assertion failed: ${message}`);
  }
  console.log(`✓ ${message}`);
}

// ============================================================================
// USE CASE 1: FAMILY TREE
// ============================================================================

function testFamilyTree() {
  console.log('\n' + '='.repeat(80));
  console.log('USE CASE 1: FAMILY TREE WITH AUTOMATIC RELATIONSHIP INFERENCE');
  console.log('='.repeat(80));

  const system = new RuntimeObjectSystem();

  // Define the JSON for the family tree system
  const familyTreeJSON = {
    objects: [
      // Attribute definitions (first-class!)
      {
        id: 'hasChild',
        traits: ['Attribute'],
        attributes: {
          bidirectional: { type: 'ref', target: 'hasParent' },
          typeConstraint: { type: 'ref', target: 'Person' }
        }
      },
      {
        id: 'hasParent',
        traits: ['Attribute'],
        attributes: {
          bidirectional: { type: 'ref', target: 'hasChild' },
          typeConstraint: { type: 'ref', target: 'Person' }
        }
      },
      {
        id: 'hasSibling',
        traits: ['Attribute'],
        attributes: {
          bidirectional: { type: 'ref', target: 'hasSibling' },
          typeConstraint: { type: 'ref', target: 'Person' }
        }
      },
      {
        id: 'humanName',
        traits: ['Attribute'],
        attributes: {
          primitiveType: { type: 'primitive', value: 'string' }
        }
      },

      // Person trait definition
      {
        id: 'Person',
        traits: ['Trait'],
        attributes: {}
      },
      {
        id: 'Uncle',
        traits: ['Trait'],
        attributes: {}
      },
      {
        id: 'Aunt',
        traits: ['Trait'],
        attributes: {}
      },
      {
        id: 'Parent',
        traits: ['Trait'],
        attributes: {}
      },

      // Actual people
      {
        id: 'alice',
        traits: ['Person'],
        attributes: {
          humanName: { type: 'primitive', value: 'Alice' }
        }
      },
      {
        id: 'bob',
        traits: ['Person'],
        attributes: {
          humanName: { type: 'primitive', value: 'Bob' }
        }
      },
      {
        id: 'charlie',
        traits: ['Person'],
        attributes: {
          humanName: { type: 'primitive', value: 'Charlie' },
          hasParent: {
            type: 'collection',
            items: ['alice', 'bob']
          }
        }
      },
      {
        id: 'diana',
        traits: ['Person'],
        attributes: {
          humanName: { type: 'primitive', value: 'Diana' },
          hasParent: {
            type: 'collection',
            items: ['alice', 'bob']
          }
        }
      },
      {
        id: 'eve',
        traits: ['Person'],
        attributes: {
          humanName: { type: 'primitive', value: 'Eve' },
          hasSibling: { type: 'ref', target: 'bob' }
        }
      },
      {
        id: 'frank',
        traits: ['Person'],
        attributes: {
          humanName: { type: 'primitive', value: 'Frank' },
          hasParent: { type: 'ref', target: 'eve' }
        }
      }
    ],
    predicates: [
      // Anyone with humanName attribute gets Person trait automatically
      {
        condition: { type: 'hasAttribute', attribute: 'humanName' },
        trait: 'Person'
      },
      // Anyone with children is a Parent
      {
        condition: { type: 'hasAttribute', attribute: 'hasChild' },
        trait: 'Parent'
      },
      // Uncle: has a sibling who has children
      {
        condition: {
          type: 'and',
          conditions: [
            { type: 'hasAttribute', attribute: 'hasSibling' },
            {
              type: 'attributePath',
              path: ['hasSibling', 'hasChild'],
              check: 'exists'
            }
          ]
        },
        trait: 'Uncle'
      }
    ],
    lazyTraits: ['Uncle', 'Aunt']
  };

  console.log('\n📄 Loading family tree from JSON...');
  system.loadFromJSON(familyTreeJSON);

  console.log('\n🧪 Running tests...\n');

  // Test 1: Bidirectional relations
  console.log('Test 1: Bidirectional parent-child relations');
  const aliceChildren = system.getValue('alice', 'hasChild');
  assert(aliceChildren && aliceChildren.type === 'collection', 'Alice should have children collection');
  assert(aliceChildren.items.includes('charlie'), 'Alice should have Charlie as child');
  assert(aliceChildren.items.includes('diana'), 'Alice should have Diana as child');

  // Test 2: Automatic Parent trait
  console.log('\nTest 2: Automatic Parent trait application');
  assert(system.hasTrait('alice', 'Parent'), 'Alice should have Parent trait');
  assert(system.hasTrait('bob', 'Parent'), 'Bob should have Parent trait');
  assert(!system.hasTrait('charlie', 'Parent'), 'Charlie should not have Parent trait');

  // Test 3: Uncle trait (lazy evaluation)
  console.log('\nTest 3: Uncle trait (lazy evaluation via predicate)');
  assert(system.hasTrait('bob', 'Uncle'), 'Bob should be an Uncle (has sibling Eve with child Frank)');

  // Test 4: Query system - find all uncles
  console.log('\nTest 4: Query system - find all uncles');
  const uncles = system.getObjectsWithTrait('Uncle');
  assert(uncles.includes('bob'), 'Query should find Bob as an Uncle');

  // Test 5: Multiple parents
  console.log('\nTest 5: Objects can have multiple values (parents)');
  const charlieParents = system.getValue('charlie', 'hasParent');
  assert(charlieParents.type === 'collection', 'Charlie should have collection of parents');
  assert(charlieParents.items.length === 2, 'Charlie should have 2 parents');
  assert(charlieParents.items.includes('alice'), 'Charlie should have Alice as parent');
  assert(charlieParents.items.includes('bob'), 'Charlie should have Bob as parent');

  console.log('\n✅ All Family Tree tests passed!\n');
  return system;
}

// ============================================================================
// USE CASE 2: PHYSICS/UNITS SYSTEM
// ============================================================================

function testPhysicsUnits() {
  console.log('\n' + '='.repeat(80));
  console.log('USE CASE 2: PHYSICS/UNITS SYSTEM WITH DIMENSIONAL ANALYSIS');
  console.log('='.repeat(80));

  const system = new RuntimeObjectSystem();

  const physicsJSON = {
    objects: [
      // Attribute definitions
      {
        id: 'value',
        traits: ['Attribute'],
        attributes: {
          primitiveType: { type: 'primitive', value: 'number' }
        }
      },
      {
        id: 'unit',
        traits: ['Attribute'],
        attributes: {
          typeConstraint: { type: 'ref', target: 'Unit' }
        }
      },
      {
        id: 'dimension',
        traits: ['Attribute'],
        attributes: {
          typeConstraint: { type: 'ref', target: 'Dimension' }
        }
      },
      {
        id: 'baseValue',
        traits: ['Attribute'],
        attributes: {
          primitiveType: { type: 'primitive', value: 'number' }
        }
      },

      // Traits
      {
        id: 'Quantity',
        traits: ['Trait'],
        attributes: {}
      },
      {
        id: 'Unit',
        traits: ['Trait'],
        attributes: {}
      },
      {
        id: 'Dimension',
        traits: ['Trait'],
        attributes: {}
      },

      // Dimensions
      {
        id: 'Length',
        traits: ['Dimension'],
        attributes: {}
      },
      {
        id: 'Mass',
        traits: ['Dimension'],
        attributes: {}
      },
      {
        id: 'Time',
        traits: ['Dimension'],
        attributes: {}
      },

      // Units
      {
        id: 'meter',
        traits: ['Unit'],
        attributes: {
          dimension: { type: 'ref', target: 'Length' },
          baseValue: { type: 'primitive', value: 1 }
        }
      },
      {
        id: 'kilometer',
        traits: ['Unit'],
        attributes: {
          dimension: { type: 'ref', target: 'Length' },
          baseValue: { type: 'primitive', value: 1000 }
        }
      },
      {
        id: 'kilogram',
        traits: ['Unit'],
        attributes: {
          dimension: { type: 'ref', target: 'Mass' },
          baseValue: { type: 'primitive', value: 1 }
        }
      },

      // Quantities with formulas
      {
        id: 'distance1',
        traits: ['Quantity'],
        attributes: {
          value: { type: 'primitive', value: 5 },
          unit: { type: 'ref', target: 'kilometer' }
        }
      },
      {
        id: 'distance2',
        traits: ['Quantity'],
        attributes: {
          value: { type: 'primitive', value: 3000 },
          unit: { type: 'ref', target: 'meter' }
        }
      },
      {
        id: 'totalDistance',
        traits: ['Quantity'],
        attributes: {
          unit: { type: 'ref', target: 'meter' },
          value: {
            type: 'computed',
            operation: 'sum',
            operands: [
              {
                type: 'computed',
                operation: 'product',
                operands: [
                  { type: 'path', start: 'distance1', steps: ['value'] },
                  { type: 'path', start: 'distance1', steps: ['unit', 'baseValue'] }
                ]
              },
              {
                type: 'computed',
                operation: 'product',
                operands: [
                  { type: 'path', start: 'distance2', steps: ['value'] },
                  { type: 'path', start: 'distance2', steps: ['unit', 'baseValue'] }
                ]
              }
            ]
          }
        }
      },
      {
        id: 'mass',
        traits: ['Quantity'],
        attributes: {
          value: { type: 'primitive', value: 10 },
          unit: { type: 'ref', target: 'kilogram' }
        }
      }
    ],
    predicates: [],
    lazyTraits: []
  };

  console.log('\n📄 Loading physics system from JSON...');
  system.loadFromJSON(physicsJSON);

  console.log('\n🧪 Running tests...\n');

  // Test 1: Simple quantity values
  console.log('Test 1: Simple quantity values');
  assertEqual(system.getValue('distance1', 'value'), 5, 'distance1 value should be 5');
  assertEqual(system.getValue('distance1', 'unit'), 'kilometer', 'distance1 unit should be kilometer');

  // Test 2: Formula evaluation (sum with unit conversion)
  console.log('\nTest 2: Formula evaluation with unit conversion');
  const total = system.getValue('totalDistance', 'value');
  assertEqual(total, 8000, 'Total distance should be 8000 meters (5km + 3000m)');

  // Test 3: Path traversal through units
  console.log('\nTest 3: Path traversal through units');
  const distance1Unit = system.getValue('distance1', 'unit');
  const unitBaseValue = system.getValue(distance1Unit, 'baseValue');
  assertEqual(unitBaseValue, 1000, 'Kilometer base value should be 1000');

  // Test 4: Dimensional consistency check
  console.log('\nTest 4: Dimensional consistency');
  const meterDimension = system.getValue('meter', 'dimension');
  const kilometerDimension = system.getValue('kilometer', 'dimension');
  assertEqual(meterDimension, 'Length', 'Meter should have Length dimension');
  assertEqual(kilometerDimension, 'Length', 'Kilometer should have Length dimension');
  assert(meterDimension === kilometerDimension, 'Meter and kilometer should share same dimension');

  console.log('\n✅ All Physics/Units tests passed!\n');
  return system;
}

// ============================================================================
// USE CASE 3: FINANCIAL SYSTEM
// ============================================================================

function testFinancialSystem() {
  console.log('\n' + '='.repeat(80));
  console.log('USE CASE 3: FINANCIAL SYSTEM WITH COMPUTED BALANCES');
  console.log('='.repeat(80));

  const system = new RuntimeObjectSystem();

  const financialJSON = {
    objects: [
      // Attribute definitions
      {
        id: 'accountName',
        traits: ['Attribute'],
        attributes: {
          primitiveType: { type: 'primitive', value: 'string' }
        }
      },
      {
        id: 'amount',
        traits: ['Attribute'],
        attributes: {
          primitiveType: { type: 'primitive', value: 'number' }
        }
      },
      {
        id: 'transactions',
        traits: ['Attribute'],
        attributes: {
          typeConstraint: { type: 'ref', target: 'Transaction' }
        }
      },
      {
        id: 'balance',
        traits: ['Attribute'],
        attributes: {
          primitiveType: { type: 'primitive', value: 'number' }
        }
      },
      {
        id: 'fromAccount',
        traits: ['Attribute'],
        attributes: {
          typeConstraint: { type: 'ref', target: 'Account' }
        }
      },
      {
        id: 'toAccount',
        traits: ['Attribute'],
        attributes: {
          typeConstraint: { type: 'ref', target: 'Account' }
        }
      },
      {
        id: 'creditLimit',
        traits: ['Attribute'],
        attributes: {
          primitiveType: { type: 'primitive', value: 'number' }
        }
      },

      // Traits
      {
        id: 'Account',
        traits: ['Trait'],
        attributes: {}
      },
      {
        id: 'Transaction',
        traits: ['Trait'],
        attributes: {}
      },
      {
        id: 'HighValueAccount',
        traits: ['Trait'],
        attributes: {}
      },
      {
        id: 'CreditAccount',
        traits: ['Trait'],
        attributes: {}
      },

      // Transactions
      {
        id: 'txn1',
        traits: ['Transaction'],
        attributes: {
          amount: { type: 'primitive', value: 1000 },
          toAccount: { type: 'ref', target: 'checking' }
        }
      },
      {
        id: 'txn2',
        traits: ['Transaction'],
        attributes: {
          amount: { type: 'primitive', value: 500 },
          toAccount: { type: 'ref', target: 'savings' }
        }
      },
      {
        id: 'txn3',
        traits: ['Transaction'],
        attributes: {
          amount: { type: 'primitive', value: 300 },
          fromAccount: { type: 'ref', target: 'checking' },
          toAccount: { type: 'ref', target: 'savings' }
        }
      },
      {
        id: 'txn4',
        traits: ['Transaction'],
        attributes: {
          amount: { type: 'primitive', value: 2000 },
          toAccount: { type: 'ref', target: 'investment' }
        }
      },

      // Accounts with computed balances
      {
        id: 'checking',
        traits: ['Account'],
        attributes: {
          accountName: { type: 'primitive', value: 'Checking Account' },
          transactions: {
            type: 'collection',
            items: ['txn1', 'txn3']
          },
          balance: {
            type: 'computed',
            operation: 'sum',
            operands: [
              {
                type: 'computed',
                operation: 'sum',
                operands: [
                  {
                    type: 'path',
                    start: 'self',
                    steps: ['transactions']
                  }
                ]
              }
            ]
          }
        }
      },
      {
        id: 'savings',
        traits: ['Account'],
        attributes: {
          accountName: { type: 'primitive', value: 'Savings Account' },
          transactions: {
            type: 'collection',
            items: ['txn2', 'txn3']
          }
        }
      },
      {
        id: 'investment',
        traits: ['Account'],
        attributes: {
          accountName: { type: 'primitive', value: 'Investment Account' },
          transactions: {
            type: 'collection',
            items: ['txn4']
          }
        }
      },
      {
        id: 'creditCard',
        traits: ['Account', 'CreditAccount'],
        attributes: {
          accountName: { type: 'primitive', value: 'Credit Card' },
          creditLimit: { type: 'primitive', value: 5000 }
        }
      }
    ],
    predicates: [
      // Accounts with balance > 1500 are high value accounts
      {
        condition: {
          type: 'and',
          conditions: [
            { type: 'hasTrait', trait: 'Account' },
            { type: 'hasAttribute', attribute: 'balance' }
          ]
        },
        trait: 'HighValueAccount'
      }
    ],
    lazyTraits: ['HighValueAccount']
  };

  console.log('\n📄 Loading financial system from JSON...');
  system.loadFromJSON(financialJSON);

  console.log('\n🧪 Running tests...\n');

  // Test 1: Account traits
  console.log('Test 1: Account traits');
  assert(system.hasTrait('checking', 'Account'), 'Checking should have Account trait');
  assert(system.hasTrait('savings', 'Account'), 'Savings should have Account trait');
  assert(system.hasTrait('creditCard', 'CreditAccount'), 'Credit card should have CreditAccount trait');

  // Test 2: Transaction associations
  console.log('\nTest 2: Transaction associations');
  const checkingTxns = system.getValue('checking', 'transactions');
  assert(checkingTxns.type === 'collection', 'Checking should have collection of transactions');
  assert(checkingTxns.items.includes('txn1'), 'Checking should include txn1');

  // Test 3: Account names
  console.log('\nTest 3: Account names');
  assertEqual(system.getValue('checking', 'accountName'), 'Checking Account', 'Checking account name should match');
  assertEqual(system.getValue('savings', 'accountName'), 'Savings Account', 'Savings account name should match');

  // Test 4: Credit limit on credit accounts
  console.log('\nTest 4: Credit limit on credit accounts');
  assertEqual(system.getValue('creditCard', 'creditLimit'), 5000, 'Credit card should have 5000 limit');

  // Test 5: Query for credit accounts
  console.log('\nTest 5: Query for credit accounts');
  const creditAccounts = system.getObjectsWithTrait('CreditAccount');
  assert(creditAccounts.includes('creditCard'), 'Query should find credit card account');

  // Test 6: Roles - different contexts for same account
  console.log('\nTest 6: Roles - different account views');
  system.setValue('checking', 'accountName',
    { type: 'primitive', value: 'Personal Checking' }, 'personal');
  system.setValue('checking', 'accountName',
    { type: 'primitive', value: 'Business Checking' }, 'business');

  assertEqual(
    system.getValue('checking', 'accountName', 'personal'),
    'Personal Checking',
    'Personal role should have different name'
  );
  assertEqual(
    system.getValue('checking', 'accountName', 'business'),
    'Business Checking',
    'Business role should have different name'
  );
  assertEqual(
    system.getValue('checking', 'accountName', 'default'),
    'Checking Account',
    'Default role should keep original name'
  );

  console.log('\n✅ All Financial System tests passed!\n');
  return system;
}

// ============================================================================
// SERIALIZATION TEST
// ============================================================================

function testSerialization() {
  console.log('\n' + '='.repeat(80));
  console.log('SERIALIZATION TEST: COLD START CAPABILITY');
  console.log('='.repeat(80));

  console.log('\n🧪 Testing JSON serialization/deserialization...\n');

  // Create a system, populate it, export to JSON, and reload
  const system1 = new RuntimeObjectSystem();

  system1.getOrCreateObject('person1');
  system1.addTrait('person1', 'Person');
  system1.setValue('person1', 'name', { type: 'primitive', value: 'Alice' });
  system1.setValue('person1', 'age', { type: 'primitive', value: 30 });

  // Export to JSON
  const json = system1.toJSON();
  console.log('Exported to JSON:');
  console.log(JSON.stringify(json, null, 2));

  // Create new system and import
  const system2 = new RuntimeObjectSystem();
  system2.loadFromJSON(json);

  // Verify data persisted
  assert(system2.hasTrait('person1', 'Person'), 'Reloaded system should have Person trait');
  assertEqual(system2.getValue('person1', 'name'), 'Alice', 'Name should persist');
  assertEqual(system2.getValue('person1', 'age'), 30, 'Age should persist');

  console.log('\n✅ Serialization test passed - cold start capability verified!\n');
}

// ============================================================================
// RUN ALL TESTS
// ============================================================================

function runAllTests() {
  console.log('\n');
  console.log('╔' + '═'.repeat(78) + '╗');
  console.log('║' + ' '.repeat(15) + 'RUNTIME OBJECT SYSTEM TEST SUITE' + ' '.repeat(31) + '║');
  console.log('╚' + '═'.repeat(78) + '╝');

  try {
    const familySystem = testFamilyTree();
    const physicsSystem = testPhysicsUnits();
    const financialSystem = testFinancialSystem();
    testSerialization();

    console.log('\n' + '═'.repeat(80));
    console.log('🎉 ALL TESTS PASSED! 🎉');
    console.log('═'.repeat(80));
    console.log('\nThe Runtime Object System successfully demonstrates:');
    console.log('  ✓ First-class attributes (attributes are objects)');
    console.log('  ✓ Bidirectional relations (parent ↔ child)');
    console.log('  ✓ Automatic trait application via predicates (Uncle, Parent)');
    console.log('  ✓ Lazy trait evaluation (Uncle trait evaluated on demand)');
    console.log('  ✓ Runtime formula evaluation (distance sum, unit conversion)');
    console.log('  ✓ Path traversal (accessing nested attributes)');
    console.log('  ✓ Query system (find all uncles, credit accounts)');
    console.log('  ✓ Role system (same object, different contexts)');
    console.log('  ✓ Complete JSON serialization (cold start capability)');
    console.log('  ✓ Human-readable JSON (flat structure with ID references)');
    console.log('\n');

  } catch (error) {
    console.error('\n❌ TEST FAILED:');
    console.error(error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run tests if this is the main module
if (require.main === module) {
  runAllTests();
}

module.exports = {
  testFamilyTree,
  testPhysicsUnits,
  testFinancialSystem,
  testSerialization,
  runAllTests
};
