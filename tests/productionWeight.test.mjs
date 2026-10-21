import assert from 'node:assert/strict'
import test from 'node:test'

import {
  productionBagWeightKg,
  productionTons,
} from '../src/lib/productionWeight.ts'

test('recognizes all supported production bag weights', () => {
  assert.equal(productionBagWeightKg('25kg'), 25)
  assert.equal(productionBagWeightKg('25 kg'), 25)
  assert.equal(productionBagWeightKg('50kg'), 50)
  assert.equal(productionBagWeightKg('Jumbo Bag (1250kg)'), 1250)
  assert.equal(productionBagWeightKg('Jumbo Bag (1350kg)'), 1350)
  assert.equal(productionBagWeightKg('Jumbo Bag (1400kg)'), 1400)
})

test('converts 25kg production bags to metric tons', () => {
  assert.equal(productionTons({ bag_type: '25kg', quantity: 40 }), 1)
  assert.equal(productionTons({ bag_type: '25kg', quantity: 100 }), 2.5)
  assert.equal(productionTons({ bag_type: '25kg', quantity: 1000 }), 25)
})

test('preserves existing production bag conversions', () => {
  assert.equal(productionTons({ bag_type: '50kg', quantity: 20 }), 1)
  assert.equal(productionTons({ bag_type: 'Jumbo Bag (1250kg)', quantity: 2 }), 2.5)
  assert.equal(productionTons({ bag_type: 'Jumbo Bag (1350kg)', quantity: 2 }), 2.7)
  assert.equal(productionTons({ bag_type: 'Jumbo Bag (1400kg)', quantity: 2 }), 2.8)
})

test('does not assign a weight to an unknown bag type', () => {
  assert.equal(productionBagWeightKg('Unknown'), null)
  assert.equal(productionTons({ bag_type: 'Unknown', quantity: 100 }), 0)
})
