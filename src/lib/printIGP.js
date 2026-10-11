import { printHeaderCSS, printHeaderHTML } from './printHeader';

export const printIGPForm = (order, items) => {
  if (!order) return;

  const printWindow = window.open('', '_blank', 'width=800,height=600');
  
  const itemsHtml = (items || []).map(item => '<tr>' +
    '<td style="padding: 8px; border-bottom: 1px solid #ddd;">' + (item.products?.product_name || "Service") + '</td>' +
    '<td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: center;">' + item.quantity + '</td>' +
    '<td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">₱' + Number(item.unit_price || 0).toFixed(2) + '</td>' +
    '<td style="padding: 8px; border-bottom: 1px solid #ddd; text-align: right;">₱' + Number(item.sub_total || 0).toFixed(2) + '</td>' +
  '</tr>').join("");

  const css = `
    body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; padding: 40px; color: #111; max-width: 800px; margin: auto; }
    ${printHeaderCSS}
    .igp-title { text-align: center; margin-bottom: 30px; padding-top: 10px; }
    .igp-title h2 { margin: 0 0 5px 0; font-size: 20px; font-weight: 700; color: #1e3a8a; font-family: 'Times New Roman', Times, serif; }
    .igp-title p { margin: 0; font-size: 14px; color: #475569; }
    .details-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-bottom: 30px; font-size: 14px; background: #f8fafc; padding: 20px; border-radius: 8px; }
    .details-grid p { margin: 0 0 5px 0; }
    .details-grid strong { color: #334155; display: inline-block; width: 120px; }
    .table { width: 100%; border-collapse: collapse; margin-bottom: 30px; }
    .table th { background: #f1f5f9; padding: 12px 10px; border-bottom: 2px solid #cbd5e1; text-align: left; font-size: 14px; color: #334155; }
    .table td { font-size: 14px; }
    .footer { display: flex; justify-content: flex-end; align-items: center; padding-top: 20px; border-top: 2px solid #cbd5e1; page-break-inside: avoid; }
    .footer-total-label { font-size: 18px; font-weight: bold; margin-right: 20px; color: #334155; }
    .footer-total-value { font-size: 24px; font-weight: bold; color: #2563eb; }
    .sig-block { margin-top: 50px; display: flex; justify-content: space-between; page-break-inside: avoid; }
    .sig-line { width: 200px; border-top: 1px solid #111; padding-top: 5px; text-align: center; font-size: 13px; font-weight: 600; }
    @media print {
      body { padding: 20px 0; }
      .actions { display: none; }
    }
  `;

  const orderIdText = order.is_inquiry ? "INQ-" + order.order_id.toString().padStart(4, '0') : order.order_id;
  const orderDateText = new Date(order.order_date || order.created_at || Date.now()).toLocaleDateString("en-PH", { year: 'numeric', month: 'long', day: 'numeric' });

  const origin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : '';
  const html = '<!DOCTYPE html>' +
    '<html>' +
      '<head>' +
        '<title>IGP #' + orderIdText + '</title>' +
        (origin ? '<base href="' + origin + '/">' : '') +
        '<style>' + css + '</style>' +
      '</head>' +
      '<body>' +
        '<div class="actions" style="margin-bottom: 20px; text-align: right;">' +
          '<button onclick="window.print()" style="padding: 8px 16px; background: #2563eb; color: white; border: none; border-radius: 4px; cursor: pointer; font-size: 14px; font-weight: bold;">Print Document</button>' +
        '</div>' +
        printHeaderHTML() +
        '<div class="igp-title">' +
          '<h2>Income Generating Project (IGP)</h2>' +
          '<p>Order / Service Request Form</p>' +
        '</div>' +
        '<div class="details-grid">' +
          '<div>' +
            '<p><strong>Reference No:</strong> ' + orderIdText + '</p>' +
            '<p><strong>Date:</strong> ' + orderDateText + '</p>' +
            '<p><strong>Status:</strong> <span style="text-transform: capitalize;">' + (order.status || 'Pending') + '</span></p>' +
          '</div>' +
          '<div>' +
            '<p><strong>Customer Form:</strong> ' + (order.customer || 'N/A') + '</p>' +
            '<p><strong>Contact:</strong> ' + (order.contact_number || 'N/A') + '</p>' +
            '<p><strong>Payment Method:</strong> ' + (order.payment_method || 'N/A') + '</p>' +
          '</div>' +
        '</div>' +
        '<table class="table">' +
          '<thead>' +
            '<tr>' +
              '<th>Description</th>' +
              '<th style="text-align: center;">Quantity</th>' +
              '<th style="text-align: right;">Unit Price</th>' +
              '<th style="text-align: right;">Amount</th>' +
            '</tr>' +
          '</thead>' +
          '<tbody>' +
            itemsHtml +
          '</tbody>' +
        '</table>' +
        '<div class="footer">' +
          '<span class="footer-total-label">Total Amount Due:</span>' +
          '<span class="footer-total-value">₱' + Number(order.total_amount || 0).toLocaleString("en-PH", { minimumFractionDigits: 2 }) + '</span>' +
        '</div>' +
        '<div class="sig-block">' +
          '<div>' +
            '<div class="sig-line" style="margin-bottom: 5px;"></div>' +
            'Prepared by' +
          '</div>' +
          '<div>' +
            '<div class="sig-line" style="margin-bottom: 5px;"></div>' +
            'Approved by' +
          '</div>' +
          '<div>' +
            '<div class="sig-line" style="margin-bottom: 5px;"></div>' +
            'Received by' +
          '</div>' +
        '</div>' +
      '</body>' +
    '</html>';

  printWindow.document.write(html);
  printWindow.document.close();
};
