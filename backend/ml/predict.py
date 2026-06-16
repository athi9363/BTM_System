#!/usr/bin/env python3
"""
Blockchain Wallet Risk Prediction - Inference Script

This script loads a trained model and makes risk predictions for wallet addresses
based on their transaction features.

Usage:
    python predict.py '{"tx_count": 120, "total_sent": 5000, ...}'

Input (JSON):
    {
        "tx_count": int,
        "total_sent": float,
        "total_received": float,
        "avg_tx": float,
        "large_tx": int,
        "small_ratio": float,
        "age": int,
        "flagged": int (0 or 1)
    }

Output (JSON):
    {
        "risk_probability": float (0.0 to 1.0),
        "prediction": int (0 = safe, 1 = risky),
        "confidence": float (0.0 to 1.0)
    }
"""

import json
import sys
import pandas as pd
import joblib
import os
from typing import Dict, Any

# Configuration
MODEL_PATH = 'risk_model.pkl'
SCALER_PATH = 'scaler.pkl'
REQUIRED_FEATURES = [
    'tx_count', 'total_sent', 'total_received', 'avg_tx',
    'large_tx', 'small_ratio', 'age', 'flagged'
]


class WalletRiskPredictor:
    """
    Wallet risk prediction engine using trained ML model.
    """
    
    def __init__(self, model_path=MODEL_PATH, scaler_path=SCALER_PATH):
        """
        Initialize predictor by loading model and scaler.
        
        Args:
            model_path (str): Path to trained model
            scaler_path (str): Path to fitted scaler
            
        Raises:
            FileNotFoundError: If model or scaler files don't exist
            Exception: If model loading fails
        """
        self.model = None
        self.scaler = None
        self._load_model(model_path, scaler_path)
    
    def _load_model(self, model_path, scaler_path):
        """
        Load the trained model and scaler from disk.
        
        Args:
            model_path (str): Path to model file
            scaler_path (str): Path to scaler file
        """
        if not os.path.exists(model_path):
            raise FileNotFoundError(
                f"Model file not found: {model_path}. "
                "Please run train.py first."
            )
        
        if not os.path.exists(scaler_path):
            raise FileNotFoundError(
                f"Scaler file not found: {scaler_path}. "
                "Please run train.py first."
            )
        
        try:
            self.model = joblib.load(model_path)
            self.scaler = joblib.load(scaler_path)
        except Exception as e:
            raise Exception(f"Failed to load model: {str(e)}")
    
    def validate_input(self, features: Dict[str, Any]) -> None:
        """
        Validate input feature dictionary.
        
        Args:
            features (dict): Input features
            
        Raises:
            ValueError: If validation fails
        """
        # Check for missing features
        missing = set(REQUIRED_FEATURES) - set(features.keys())
        if missing:
            raise ValueError(
                f"Missing required features: {', '.join(missing)}. "
                f"Required: {', '.join(REQUIRED_FEATURES)}"
            )
        
        # Type and range validation
        try:
            # Integer fields
            for field in ['tx_count', 'large_tx', 'age', 'flagged']:
                val = features[field]
                if not isinstance(val, (int, float)):
                    raise ValueError(f"{field} must be numeric")
                if val < 0:
                    raise ValueError(f"{field} must be non-negative")
            
            # Float fields
            for field in ['total_sent', 'total_received', 'avg_tx', 'small_ratio']:
                val = features[field]
                if not isinstance(val, (int, float)):
                    raise ValueError(f"{field} must be numeric")
                if val < 0:
                    raise ValueError(f"{field} must be non-negative")
            
            # Binary field
            if features['flagged'] not in [0, 1]:
                raise ValueError("flagged must be 0 or 1")
            
            # Ratio field
            if not 0 <= features['small_ratio'] <= 1:
                raise ValueError("small_ratio must be between 0 and 1")
                
        except (KeyError, TypeError) as e:
            raise ValueError(f"Invalid feature format: {str(e)}")
    
    def prepare_features(self, features: Dict[str, Any]) -> pd.DataFrame:
        """
        Convert feature dictionary to DataFrame with correct column order.
        
        Args:
            features (dict): Input features
            
        Returns:
            pd.DataFrame: Prepared features
        """
        # Ensure correct column order
        feature_list = [features[col] for col in REQUIRED_FEATURES]
        df = pd.DataFrame([feature_list], columns=REQUIRED_FEATURES)
        return df
    
    def predict(self, features: Dict[str, Any]) -> Dict[str, Any]:
        """
        Make risk prediction for a wallet.
        
        Args:
            features (dict): Wallet transaction features
            
        Returns:
            dict: Prediction results
                {
                    "risk_probability": float,
                    "prediction": int,
                    "confidence": float
                }
        """
        # Validate input
        self.validate_input(features)
        
        # Prepare features
        X = self.prepare_features(features)
        
        # Scale features
        X_scaled = self.scaler.transform(X)
        
        # Make prediction
        prediction = self.model.predict(X_scaled)[0]
        probabilities = self.model.predict_proba(X_scaled)[0]
        
        # Extract probabilities
        risk_probability = float(probabilities[1])  # Probability of class 1 (risky)
        safe_probability = float(probabilities[0])  # Probability of class 0 (safe)
        
        # Confidence is the max probability
        confidence = float(max(probabilities))
        
        return {
            "risk_probability": round(risk_probability, 4),
            "prediction": int(prediction),
            "confidence": round(confidence, 4),
            "safe_probability": round(safe_probability, 4)
        }


def main():
    """
    Main prediction function - handles CLI input/output.
    """
    try:
        # Check if input provided
        if len(sys.argv) < 2:
            print(json.dumps({
                "error": "No input provided",
                "usage": "python predict.py '{\"tx_count\": 120, \"total_sent\": 5000, ...}'"
            }), file=sys.stderr)
            sys.exit(1)
        
        # Parse JSON input
        try:
            input_data = json.loads(sys.argv[1])
        except json.JSONDecodeError as e:
            print(json.dumps({
                "error": f"Invalid JSON input: {str(e)}"
            }), file=sys.stderr)
            sys.exit(1)
        
        # Initialize predictor
        predictor = WalletRiskPredictor()
        
        # Make prediction
        result = predictor.predict(input_data)
        
        # Output JSON result
        print(json.dumps(result))
        
    except FileNotFoundError as e:
        print(json.dumps({
            "error": str(e),
            "hint": "Run 'python train.py' first to generate the model"
        }), file=sys.stderr)
        sys.exit(1)
        
    except ValueError as e:
        print(json.dumps({
            "error": f"Validation error: {str(e)}"
        }), file=sys.stderr)
        sys.exit(1)
        
    except Exception as e:
        print(json.dumps({
            "error": f"Prediction failed: {str(e)}"
        }), file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
