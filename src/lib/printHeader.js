/**
 * Shared BISU official letterhead header for all printed documents.
 * Mirrors the official BISU Candijay header with seal, text, and certification marks.
 * 
 * Uses the logo.png from /public as the BISU seal.
 */

/**
 * Returns the CSS styles for the official BISU print header.
 */
export const printHeaderCSS = `
  .bisu-print-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 12px 20px 10px;
    border-bottom: 3px solid #1a3a6b;
    margin-bottom: 20px;
    gap: 12px;
  }

  .bisu-header-seal {
    flex: 0 0 auto;
  }

  .bisu-header-seal img {
    width: 75px;
    height: 75px;
    object-fit: contain;
    display: block;
  }

  .bisu-header-center {
    flex: 1;
    text-align: center;
    line-height: 1.35;
  }

  .bisu-header-republic {
    font-size: 10px;
    font-style: italic;
    color: #333;
    letter-spacing: 0.5px;
    margin-bottom: 1px;
  }

  .bisu-header-name {
    font-size: 16px;
    font-weight: 800;
    color: #1a3a6b;
    letter-spacing: 1.2px;
    text-transform: uppercase;
    margin-bottom: 1px;
    font-family: 'Times New Roman', Times, serif;
  }

  .bisu-header-address {
    font-size: 9.5px;
    color: #555;
    margin-bottom: 1px;
  }

  .bisu-header-office {
    font-size: 9.5px;
    color: #555;
    margin-bottom: 2px;
  }

  .bisu-header-motto {
    font-size: 9.5px;
    font-style: italic;
    color: #1a3a6b;
    font-weight: 600;
    letter-spacing: 0.3px;
  }

  .bisu-header-logos {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .bisu-header-cert {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
  }

  .bisu-header-cert-badge {
    width: 36px;
    height: 36px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 6px;
    font-weight: 700;
    text-align: center;
    line-height: 1.1;
  }

  .bisu-bagong-ph {
    background: linear-gradient(135deg, #ce1126 0%, #0038a8 50%, #fcd116 100%);
    color: white;
    font-size: 5.5px;
    letter-spacing: 0.3px;
    text-transform: uppercase;
  }

  .bisu-tuv-badge {
    background: #004d9f;
    color: white;
    font-size: 4.5px;
    letter-spacing: 0.2px;
  }

  .bisu-cert-label {
    font-size: 6.5px;
    color: #666;
    text-align: center;
    max-width: 40px;
    line-height: 1.2;
  }

  .bisu-iso-label {
    font-size: 7px;
    color: #444;
    font-weight: 600;
    text-align: right;
    line-height: 1.3;
  }

  .bisu-iso-label span {
    display: block;
    font-size: 6px;
    color: #888;
    font-weight: 400;
  }

  /* Thermal Receipt variant */
  .receipt-bisu-header {
    text-align: center;
    margin-bottom: 10px;
    padding-bottom: 8px;
    border-bottom: 1.5px dashed #aaa;
  }

  .receipt-bisu-logo {
    width: 58px;
    height: 58px;
    object-fit: contain;
    margin: 0 auto 6px;
    display: block;
  }

  .receipt-bisu-republic {
    font-size: 8px;
    color: #666;
    text-transform: uppercase;
    letter-spacing: 0.8px;
    line-height: 1.2;
  }

  .receipt-bisu-name {
    font-size: 11px;
    font-weight: 800;
    color: #1a1a1a;
    letter-spacing: 0.8px;
    text-transform: uppercase;
    margin: 2px 0 1px;
    font-family: 'Times New Roman', Times, serif;
  }

  .receipt-bisu-campus {
    font-size: 7.5px;
    color: #555;
    line-height: 1.3;
  }

  .receipt-bisu-pbs {
    font-size: 8.5px;
    color: #1a3a6b;
    font-weight: 700;
    letter-spacing: 0.5px;
    margin-top: 3px;
  }

  @media print {
    .bisu-print-header, .receipt-bisu-header {
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
      color-adjust: exact;
    }
  }
`;

/**
 * Returns the HTML for the official BISU print header.
 * @param {Object} [options]
 * @param {string} [options.logoSrc] - Path to the BISU seal logo, defaults to /logo.png
 * @param {'standard'|'receipt'} [options.variant] - Layout style ('standard' or 'receipt')
 */
export const printHeaderHTML = (options = {}) => {
  const origin = typeof window !== 'undefined' && window.location.origin ? window.location.origin : '';
  const logoSrc = options.logoSrc || (origin ? `${origin}/logo.png` : '/logo.png');

  if (options.variant === 'receipt') {
    return `
      <div class="receipt-bisu-header">
        <img src="${logoSrc}" alt="BISU Seal" class="receipt-bisu-logo" />
        <div class="receipt-bisu-republic">Republic of the Philippines</div>
        <div class="receipt-bisu-name">Bohol Island State University</div>
        <div class="receipt-bisu-campus">Candijay Campus &bull; Cogtong, Candijay, Bohol</div>
        <div class="receipt-bisu-pbs">Production Business Services (PBS)</div>
      </div>
    `;
  }

  return `
    <div class="bisu-print-header">
      <div class="bisu-header-seal">
        <img src="${logoSrc}" alt="BISU Seal" />
      </div>
      <div class="bisu-header-center">
        <div class="bisu-header-republic">Republic of the Philippines</div>
        <div class="bisu-header-name">Bohol Island State University</div>
        <div class="bisu-header-address">Cogtong, Candijay, Bohol, 6312 Philippines</div>
        <div class="bisu-header-office">Office of the Campus Director</div>
        <div class="bisu-header-motto">Balance | Integrity | Stewardship | Uprightness</div>
      </div>
      <div class="bisu-header-logos">
        <div class="bisu-header-cert">
          <div class="bisu-header-cert-badge bisu-bagong-ph">BAGONG<br/>PILIPINAS</div>
          <div class="bisu-cert-label">Bagong Pilipinas</div>
        </div>
        <div class="bisu-header-cert">
          <div class="bisu-header-cert-badge bisu-tuv-badge">TÜV<br/>Rheinland<br/>CERTIFIED</div>
          <div class="bisu-cert-label">Certified</div>
        </div>
        <div class="bisu-iso-label">
          Management<br/>System
          <span>ISO 9001:2015</span>
        </div>
      </div>
    </div>
  `;
};
