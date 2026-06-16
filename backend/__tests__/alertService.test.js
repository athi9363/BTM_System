const alertService = require('../src/services/alertService');

describe('Alert Service', () => {
  describe('generateAlertId', () => {
    it('should generate unique alert IDs', () => {
      const id1 = alertService.generateAlertId();
      const id2 = alertService.generateAlertId();
      
      expect(id1).toMatch(/^ALERT-\d+-[a-z0-9]+$/);
      expect(id2).toMatch(/^ALERT-\d+-[a-z0-9]+$/);
      expect(id1).not.toBe(id2);
    });
  });

  describe('getRiskDescription', () => {
    it('should generate description from risk factors', () => {
      const riskData = {
        factors: {
          transactionFrequency: { score: 80 },
          transactionVolume: { score: 75 },
          smallTransferPattern: { score: 20 },
          newWalletLargeTransfer: { score: 0 },
          flaggedWalletInteraction: { score: 60 },
        },
      };

      const description = alertService.getRiskDescription(riskData);
      
      expect(description).toContain('High transaction frequency');
      expect(description).toContain('high transaction volume');
      expect(description).toContain('flagged wallets');
    });

    it('should return default description when no factors', () => {
      const description = alertService.getRiskDescription({});
      
      expect(description).toBe('Multiple risk indicators detected');
    });
  });
});
