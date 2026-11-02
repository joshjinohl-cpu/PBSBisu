export function checkoutPayload(body) {
  if (!body || !Array.isArray(body.items) || !body.items.length || body.items.length>100) throw new Error('Your cart must contain 1–100 items.');
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(body.request_id || '')) throw new Error('Invalid checkout request.');
  const items=body.items.map(item=> {
    if (!Number.isSafeInteger(item.product_id) || item.product_id<1 || item.product_id>2147483647 || !Number.isSafeInteger(item.quantity) || item.quantity<1 || item.quantity>100000) throw new Error('Invalid cart item.');
    return { product_id:item.product_id, quantity:item.quantity };
  });
  if (!['CASH','GCASH','CREDIT','COD'].includes(body.payment_method) || !['PICKUP','DELIVERY'].includes(body.delivery_method)) throw new Error('Invalid payment or delivery method.');
  if (typeof body.delivery_address!=='string' || !body.delivery_address.trim() || body.delivery_address.length>1000) throw new Error('A delivery or pickup address is required.');
  if (typeof body.expected_total!=='number' || !Number.isFinite(body.expected_total) || body.expected_total<0) throw new Error('Invalid order total.');
  const reference_number = body.payment_method === 'GCASH' && typeof body.reference_number === 'string'
    ? body.reference_number.trim()
    : '';
  if (reference_number.length > 120) throw new Error('GCash reference number must be at most 120 characters.');
  return { items,payment_method:body.payment_method,delivery_method:body.delivery_method,delivery_address:body.delivery_address.trim(),expected_total:body.expected_total,reference_number };
}

export function ratingPayload(body) {
  if (!body || !Number.isInteger(body.stars) || body.stars<1 || body.stars>5) throw new Error('Stars must be an integer from 1 to 5.');
  const order=body.order_id ?? null, inquiry=body.service_inquiry_id ?? null;
  if ((order!==null)===(inquiry!==null)) throw new Error('Choose exactly one transaction.');
  const id=order ?? inquiry;
  if (!Number.isSafeInteger(id) || id<1 || id>2147483647) throw new Error('Invalid transaction.');
  if (body.comment!==undefined && (typeof body.comment!=='string' || body.comment.length>2000)) throw new Error('Comment must be at most 2000 characters.');
  return { p_order:order,p_inquiry:inquiry,p_stars:body.stars,p_comment:body.comment || '' };
}
