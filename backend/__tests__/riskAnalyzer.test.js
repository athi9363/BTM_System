const riskAnalyzer = require('../src/services/riskAnalyzer');

describe('Risk Analyzer', () => {
  describe('calculateWeightedScore', () => {
    it('should calculate correct weighted score', () => {
      const factors = {
        transactionFrequency: { score: 50, indicators: [] },
        transactionVolume: { score: 80, indicators: [] },
        smallTransferPattern: { score: 30, indicators: [] },
        newWalletLargeTransfer: { score: 0, indicators: [] },
        flaggedWalletInteraction: { score: 100, indicators: [] },
      };

      const score = riskAnalyzer.calculateWeightedScore(factors);
      
      // Expected: 50*0.15 + 80*0.25 + 30*0.15 + 0*0.20 + 100*0.25 = 57.0
      expect(score).toBeCloseTo(57.0, 1);
    });

    it('should return score between 0 and 100', () => {
      const factors = {
        transactionFrequency: { score: 100, indicators: [] },
        transactionVolume: { score: 100, indicators: [] },
        smallTransferPattern: { score: 100, indicators: [] },
        newWalletLargeTransfer: { score: 100, indicators: [] },
        flaggedWalletInteraction: { score: 100, indicators: [] },
      };

      const score = riskAnalyzer.calculateWeightedScore(factors);
      
      expect(score).toBeGreaterThanOrEqual(0);
      expect(score).toBeLessThanOrEqual(100);
    });
  });

  describe('determineRiskLevel', () => {
    it('should return "low" for scores < 30', () => {
      expect(riskAnalyzer.determineRiskLevel(0)).toBe('low');
      expect(riskAnalyzer.determineRiskLevel(15)).toBe('low');
      expect(riskAnalyzer.determineRiskLevel(29)).toBe('low');
    });

    it('should return "medium" for scores 30-49', () => {
      expect(riskAnalyzer.determineRiskLevel(30)).toBe('medium');
      expect(riskAnalyzer.determineRiskLevel(40)).toBe('medium');
      expect(riskAnalyzer.determineRiskLevel(49)).toBe('medium');
    });

    it('should return "high" for scores 50-69', () => {
      expect(riskAnalyzer.determineRiskLevel(50)).toBe('high');
      expect(riskAnalyzer.determineRiskLevel(60)).toBe('high');
      expect(riskAnalyzer.determineRiskLevel(69)).toBe('high');
    });

    it('should return "critical" for scores >= 70', () => {
      expect(riskAnalyzer.determineRiskLevel(70)).toBe('critical');
      expect(riskAnalyzer.determineRiskLevel(85)).toBe('critical');
      expect(riskAnalyzer.determineRiskLevel(100)).toBe('critical');
    });
  });

  describe('compileIndicators', () => {
    it('should compile all indicators from factors', () => {
      const factors = {
        transactionFrequency: {
          score: 75,
          indicators: [
            { type: 'high_frequency', severity: 'medium', description: 'Test' },
          ],
        },
        transactionVolume: {
          score: 50,
          indicators: [
            { type: 'high_volume', severity: 'low', description: 'Test 2' },
          ],
        },
        smallTransferPattern: { score: 0, indicators: [] },
        newWalletLargeTransfer: { score: 0, indicators: [] },
        flaggedWalletInteraction: { score: 0, indicators: [] },
      };

      const indicators = riskAnalyzer.compileIndicators(factors);
      
      expect(indicators).toHaveLength(2);
      expect(indicators[0].type).toBe('high_frequency');
      expect(indicators[1].type).toBe('high_volume');
    });
  });
});
