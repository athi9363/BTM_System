const WalletProfile = require('../models/WalletProfile');
const RiskScore = require('../models/RiskScore');
const Transaction = require('../models/Transaction');
const Alert = require('../models/Alert');
const logger = require('../utils/logger');

class SARGenerator {
  /**
   * Compile printable compliance HTML report for a wallet
   * @param {string} address - Wallet address
   */
  async generateReportHTML(address) {
    try {
      address = address.toLowerCase();
      
      const [profile, latestScore, transactions, activeAlerts] = await Promise.all([
        WalletProfile.findOne({ address }).exec(),
        RiskScore.findOne({ walletAddress: address }).sort({ createdAt: -1 }).exec(),
        Transaction.find({ $or: [{ from: address }, { to: address }] })
          .sort({ timestamp: -1 })
          .limit(10)
          .exec(),
        Alert.find({ walletAddress: address, status: { $in: ['new', 'acknowledged'] } }).exec()
      ]);

      if (!profile) {
        throw new Error('Wallet profile not found');
      }

      // Generate HTML report structure
      return `
      <!DOCTYPE html>
      <html lang="en">
      <head>
        <meta charset="UTF-8">
        <title>Suspicious Activity Report - ${address}</title>
        <style>
          body {
            font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif;
            line-height: 1.6;
            color: #1a1a1a;
            margin: 0;
            padding: 40px;
            background-color: #ffffff;
          }
          .header {
            border-bottom: 3px double #0d47a1;
            padding-bottom: 20px;
            margin-bottom: 30px;
            display: flex;
            justify-content: space-between;
            align-items: center;
          }
          .header h1 {
            color: #0d47a1;
            margin: 0;
            font-size: 26px;
            text-transform: uppercase;
            letter-spacing: 1px;
          }
          .header .doc-id {
            font-family: monospace;
            font-size: 14px;
            color: #555;
          }
          .section {
            margin-bottom: 25px;
            page-break-inside: avoid;
          }
          .section-title {
            font-size: 18px;
            color: #0d47a1;
            border-bottom: 1px solid #bbdefb;
            padding-bottom: 5px;
            margin-bottom: 15px;
            text-transform: uppercase;
          }
          .grid {
            display: grid;
            grid-template-columns: repeat(2, 1fr);
            gap: 15px;
          }
          .card {
            border: 1px solid #e0e0e0;
            border-radius: 4px;
            padding: 15px;
            background-color: #fafafa;
          }
          .card-title {
            font-weight: bold;
            margin-bottom: 10px;
            color: #333;
            border-bottom: 1px solid #eee;
            padding-bottom: 3px;
          }
          .info-row {
            display: flex;
            justify-content: space-between;
            margin-bottom: 8px;
            font-size: 14px;
          }
          .info-label {
            color: #666;
            font-weight: 500;
          }
          .info-value {
            font-weight: bold;
            color: #222;
            word-break: break-all;
          }
          .badge {
            display: inline-block;
            padding: 3px 8px;
            font-size: 12px;
            font-weight: bold;
            border-radius: 3px;
            text-transform: uppercase;
          }
          .badge-critical { background-color: #ffebee; color: #c62828; }
          .badge-high { background-color: #fff3e0; color: #ef6c00; }
          .badge-medium { background-color: #fffde7; color: #f9a825; }
          .badge-low { background-color: #e8f5e9; color: #2e7d32; }
          .badge-tag { background-color: #e3f2fd; color: #1565c0; margin-right: 5px; }
          
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 10px;
            font-size: 13px;
          }
          th, td {
            border: 1px solid #e0e0e0;
            padding: 10px 8px;
            text-align: left;
          }
          th {
            background-color: #f5f5f5;
            color: #333;
            font-weight: bold;
          }
          tr:nth-child(even) { background-color: #fbfbfb; }
          
          .risk-meter {
            display: flex;
            align-items: center;
            gap: 15px;
          }
          .risk-score-circle {
            width: 70px;
            height: 70px;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 24px;
            font-weight: bold;
            color: white;
          }
          .score-critical { background-color: #d32f2f; }
          .score-high { background-color: #ef6c00; }
          .score-medium { background-color: #fbc02d; color: #111; }
          .score-low { background-color: #388e3c; }

          .signature-area {
            margin-top: 50px;
            display: flex;
            justify-content: space-between;
            page-break-inside: avoid;
          }
          .signature-box {
            width: 45%;
            border-top: 1px solid #666;
            padding-top: 10px;
            text-align: center;
            font-size: 14px;
          }
          .print-button-container {
            display: flex;
            justify-content: flex-end;
            margin-bottom: 20px;
          }
          .btn-print {
            background-color: #0d47a1;
            color: white;
            border: none;
            padding: 10px 20px;
            font-size: 14px;
            font-weight: bold;
            border-radius: 4px;
            cursor: pointer;
            box-shadow: 0 2px 5px rgba(0,0,0,0.2);
            transition: all 0.3s ease;
          }
          .btn-print:hover {
            background-color: #1565c0;
            box-shadow: 0 4px 8px rgba(0,0,0,0.3);
          }
          
          @media print {
            .print-button-container { display: none; }
            body { padding: 0; }
          }
        </style>
      </head>
      <body>
        <div class="print-button-container">
          <button class="btn-print" onclick="window.print()">Print Report / Save as PDF</button>
        </div>
        
        <div class="header">
          <div>
            <h1>Suspicious Activity Report (SAR)</h1>
            <div style="font-size: 14px; color: #555; margin-top: 5px;">Compliance & Blockchain Intelligence Documentation</div>
          </div>
          <div class="doc-id">
            Document Reference ID: BTM-SAR-${Date.now()}-${address.substring(2, 8).toUpperCase()}
          </div>
        </div>

        <div class="section">
          <div class="section-title">1. Target Entity Profile</div>
          <div class="grid">
            <div class="card">
              <div class="card-title">General Information</div>
              <div class="info-row">
                <span class="info-label">Wallet Address</span>
                <span class="info-value" style="font-family: monospace;">${address}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Network / Chain ID</span>
                <span class="info-value">${profile.network?.toUpperCase()} (Chain ID: ${profile.chainId})</span>
              </div>
              <div class="info-row">
                <span class="info-label">Activity Status</span>
                <span class="info-value">
                  <span class="badge ${profile.isFlagged ? 'badge-critical' : 'badge-low'}">
                    ${profile.isFlagged ? 'FLAGGED / SUSPICIOUS' : 'ACTIVE'}
                  </span>
                </span>
              </div>
              <div class="info-row">
                <span class="info-label">Tags / Labels</span>
                <span class="info-value">
                  ${profile.labels.map(l => `<span class="badge badge-tag">${l}</span>`).join(' ') || 'None'}
                </span>
              </div>
            </div>
            
            <div class="card">
              <div class="card-title">Risk Assessment Summary</div>
              <div class="risk-meter">
                <div class="risk-score-circle score-${profile.riskLevel}">
                  ${profile.currentRiskScore}
                </div>
                <div>
                  <div style="font-weight: bold; font-size: 18px; text-transform: uppercase;" class="score-text-${profile.riskLevel}">
                    ${profile.riskLevel} Risk rating
                  </div>
                  <div style="font-size: 13px; color: #666; margin-top: 5px;">
                    Last Risk Analysis Date: ${profile.lastRiskAnalysis ? new Date(profile.lastRiskAnalysis).toLocaleString() : 'N/A'}
                  </div>
                  <div style="font-size: 13px; color: #666;">
                    Total Active Alerts: ${activeAlerts.length}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div class="section">
          <div class="section-title">2. Behavioral Risk Factors</div>
          <div class="grid">
            <div class="card">
              <div class="card-title">Transaction & Volume Metrics</div>
              <div class="info-row">
                <span class="info-label">Total Transactions</span>
                <span class="info-value">${profile.totalTransactions}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Sent Volume</span>
                <span class="info-value">${profile.totalVolumeSent.toFixed(4)} MATIC</span>
              </div>
              <div class="info-row">
                <span class="info-label">Received Volume</span>
                <span class="info-value">${profile.totalVolumeReceived.toFixed(4)} MATIC</span>
              </div>
              <div class="info-row">
                <span class="info-label">Average Tx Value</span>
                <span class="info-value">${profile.averageTransactionValue.toFixed(4)} MATIC</span>
              </div>
            </div>
            
            <div class="card">
              <div class="card-title">Flagged Interactions & Indicators</div>
              <div class="info-row">
                <span class="info-label">Flagged Wallet Contacts</span>
                <span class="info-value">${profile.flaggedWalletInteractions}</span>
              </div>
              <div class="info-row">
                <span class="info-label">First Seen</span>
                <span class="info-value">${new Date(profile.firstSeenAt).toLocaleString()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Last Seen</span>
                <span class="info-value">${new Date(profile.lastSeenAt).toLocaleString()}</span>
              </div>
              <div class="info-row">
                <span class="info-label">Interacted with Mixers</span>
                <span class="info-value">${profile.labels.includes('mixer') ? 'Yes' : 'No'}</span>
              </div>
            </div>
          </div>
        </div>

        ${latestScore && latestScore.indicators && latestScore.indicators.length > 0 ? `
        <div class="section">
          <div class="section-title">3. Suspicious Indicators Log</div>
          <table>
            <thead>
              <tr>
                <th>Indicator Type</th>
                <th>Severity</th>
                <th>Description</th>
              </tr>
            </thead>
            <tbody>
              ${latestScore.indicators.map(ind => `
                <tr>
                  <td style="font-weight: bold; text-transform: uppercase;">${ind.type.replace(/_/g, ' ')}</td>
                  <td><span class="badge badge-${ind.severity}">${ind.severity}</span></td>
                  <td>${ind.description}</td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        ` : ''}

        <div class="section">
          <div class="section-title">4. Recent Transaction History (Max 10)</div>
          <table>
            <thead>
              <tr>
                <th>Tx Hash</th>
                <th>Timestamp</th>
                <th>Direction</th>
                <th>Counterparty</th>
                <th>Value (Ether/MATIC)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              ${transactions.map(tx => {
                const isSent = tx.from === address;
                const counterparty = isSent ? tx.to : tx.from;
                return `
                  <tr>
                    <td style="font-family: monospace; font-size: 11px;">${tx.hash}</td>
                    <td>${new Date(tx.timestamp).toLocaleString()}</td>
                    <td><span class="badge ${isSent ? 'badge-high' : 'badge-low'}">${isSent ? 'OUT' : 'IN'}</span></td>
                    <td style="font-family: monospace; font-size: 11px;">${counterparty || 'Contract Creation'}</td>
                    <td>${tx.valueInEther.toFixed(4)}</td>
                    <td><span class="badge badge-${tx.status === 'success' ? 'low' : 'critical'}">${tx.status}</span></td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>

        <div class="signature-area">
          <div class="signature-box">
            <br><br><br>
            <strong>Compliance Analyst Officer Signature</strong>
            <div style="font-size: 12px; color: #666; margin-top: 5px;">Date: ${new Date().toLocaleDateString()}</div>
          </div>
          <div class="signature-box">
            <br><br><br>
            <strong>Internal Security Director Approval</strong>
            <div style="font-size: 12px; color: #666; margin-top: 5px;">BTM Platform Core Engine Verified</div>
          </div>
        </div>
      </body>
      </html>
      `;
    } catch (error) {
      logger.error('Error generating compliance report:', error);
      throw error;
    }
  }
}

module.exports = new SARGenerator();
