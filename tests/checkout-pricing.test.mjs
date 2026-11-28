import test from 'node:test'
import assert from 'node:assert/strict'
import { computeServiceFeeMinor, serviceFeeBpsFromPercent, priceOrder } from '../lib/checkout-pricing.ts'

test('checkout matches fee terms worked examples, including 12 and 15 percent', () => {
  for (const [base, bps, fee] of [[15000,200,300],[25000,1200,3000],[70000,1200,8400],[75000,1200,9000],[27778,200,556],[1000000,200,20000],[0,1200,0],[15000,1001,1502],[15000,1500,2250]]) {
    assert.equal(computeServiceFeeMinor(base,bps),fee)
    const priced=priceOrder([{id:'ticket',price:base/100,quantity:1}],null,bps)
    assert.equal(priced.totalMinor,base+fee)
  }
})
test('buyer fee cap accepts 15 percent and rejects out-of-range or fractional basis points', () => {
  assert.equal(serviceFeeBpsFromPercent(12.5),1250)
  assert.equal(serviceFeeBpsFromPercent(15),1500)
  for (const value of [15.01,1.001,-1,NaN]) assert.equal(serviceFeeBpsFromPercent(value),0)
  assert.equal(computeServiceFeeMinor(15000,1501),0)
})
