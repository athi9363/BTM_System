#!/usr/bin/env python3
"""
Blockchain Wallet Risk Prediction - Model Training Script

This script trains a Random Forest classifier to predict wallet risk levels
based on transaction patterns and behavioral features.

Usage:
    python train.py

Output:
    - risk_model.pkl: Trained model file
    - Console: Training metrics and classification report
"""

import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestClassifier
from sklearn.metrics import (
    classification_report, 
    confusion_matrix, 
    accuracy_score,
    roc_auc_score,
    precision_recall_fscore_support
)
from sklearn.preprocessing import StandardScaler
import joblib
import os
import sys

# Configuration
RANDOM_STATE = 42
TEST_SIZE = 0.2
MODEL_OUTPUT_PATH = 'risk_model.pkl'
SCALER_OUTPUT_PATH = 'scaler.pkl'
DATA_PATH = 'sample_data.csv'


def load_data(file_path):
    """
    Load and validate the dataset.
    
    Args:
        file_path (str): Path to CSV file
        
    Returns:
        pd.DataFrame: Loaded dataset
        
    Raises:
        FileNotFoundError: If data file doesn't exist
        ValueError: If required columns are missing
    """
    if not os.path.exists(file_path):
        raise FileNotFoundError(f"Dataset not found: {file_path}")
    
    df = pd.read_csv(file_path)
    
    # Validate required columns
    required_columns = [
        'tx_count', 'total_sent', 'total_received', 'avg_tx',
        'large_tx', 'small_ratio', 'age', 'flagged', 'label'
    ]
    
    missing_cols = set(required_columns) - set(df.columns)
    if missing_cols:
        raise ValueError(f"Missing required columns: {missing_cols}")
    
    print(f"[SUCCESS] Loaded dataset: {len(df)} samples, {len(df.columns)} features")
    return df


def preprocess_data(df):
    """
    Prepare data for training, applying SMOTE to balance classes if available.
    
    Args:
        df (pd.DataFrame): Raw dataset
        
    Returns:
        tuple: (X_train, X_test, y_train, y_test, scaler)
    """
    # Separate features and target
    X = df.drop('label', axis=1)
    y = df['label']
    
    # Check class balance
    class_counts = y.value_counts()
    print(f"\n[INFO] Class Distribution:")
    print(f"   Safe (0): {class_counts.get(0, 0)} samples ({class_counts.get(0, 0)/len(y)*100:.1f}%)")
    print(f"   Risky (1): {class_counts.get(1, 0)} samples ({class_counts.get(1, 0)/len(y)*100:.1f}%)")
    
    # Split data
    X_train, X_test, y_train, y_test = train_test_split(
        X, y, 
        test_size=TEST_SIZE, 
        random_state=RANDOM_STATE,
        stratify=y  # Maintain class distribution in splits
    )
    
    # Handle Class Imbalance using SMOTE if installed
    try:
        from imblearn.over_sampling import SMOTE
        print("\n[SMOTE] Applying SMOTE to balance training classes...")
        smote = SMOTE(random_state=RANDOM_STATE)
        X_train_res, y_train_res = smote.fit_resample(X_train, y_train)
        print(f"   Resampled training set: {len(X_train_res)} samples")
    except ImportError:
        print("\n[WARNING] imbalanced-learn not installed. Skipping SMOTE oversampling.")
        X_train_res, y_train_res = X_train, y_train
        
    # Feature scaling (important for tree-based models with different scales)
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train_res)
    X_test_scaled = scaler.transform(X_test)
    
    print(f"\n[INFO] Data Split:")
    print(f"   Training set: {len(X_train_scaled)} resampled samples")
    print(f"   Test set: {len(X_test)} samples")
    
    return X_train_scaled, X_test_scaled, y_train_res, y_test, scaler, X.columns


def train_model(X_train, y_train):
    """
    Train Random Forest classifier with Grid Search hyperparameter optimization.
    
    Args:
        X_train: Training features
        y_train: Training labels
        
    Returns:
        RandomForestClassifier: Trained model with optimized hyperparameters
    """
    from sklearn.model_selection import GridSearchCV
    print(f"\n[INFO] Tuning Hyperparameters using Grid Search...")
    
    rf = RandomForestClassifier(random_state=RANDOM_STATE, n_jobs=-1, class_weight='balanced')
    
    param_grid = {
        'n_estimators': [50, 100, 200],
        'max_depth': [6, 10, 15, None],
        'min_samples_split': [2, 5],
        'min_samples_leaf': [1, 2]
    }
    
    grid_search = GridSearchCV(
        estimator=rf,
        param_grid=param_grid,
        cv=5,
        scoring='roc_auc',
        n_jobs=-1,
        verbose=0
    )
    
    grid_search.fit(X_train, y_train)
    
    print(f"[SUCCESS] Grid Search complete. Best parameters: {grid_search.best_params_}")
    print(f"   Best Cross-Validation ROC-AUC: {grid_search.best_score_:.4f}")
    
    return grid_search.best_estimator_


def evaluate_model(model, X_test, y_test, feature_names):
    """
    Evaluate model performance and print detailed metrics.
    
    Args:
        model: Trained classifier
        X_test: Test features
        y_test: Test labels
        feature_names: List of feature names
    """
    # Predictions
    y_pred = model.predict(X_test)
    y_pred_proba = model.predict_proba(X_test)[:, 1]
    
    # Calculate metrics
    accuracy = accuracy_score(y_test, y_pred)
    roc_auc = roc_auc_score(y_test, y_pred_proba)
    
    print(f"\n[INFO] Model Performance Metrics:")
    print(f"   Accuracy: {accuracy:.4f} ({accuracy*100:.2f}%)")
    print(f"   ROC-AUC Score: {roc_auc:.4f}")
    
    # Detailed classification report
    print(f"\n[INFO] Classification Report:")
    print(classification_report(
        y_test, y_pred, 
        target_names=['Safe (0)', 'Risky (1)'],
        digits=4
    ))
    
    # Confusion Matrix
    cm = confusion_matrix(y_test, y_pred)
    print(f"\n[INFO] Confusion Matrix:")
    print(f"                Predicted Safe  Predicted Risky")
    print(f"   Actual Safe       {cm[0][0]:6d}          {cm[0][1]:6d}")
    print(f"   Actual Risky      {cm[1][0]:6d}          {cm[1][1]:6d}")
    
    # Feature Importance
    feature_importance = pd.DataFrame({
        'feature': feature_names,
        'importance': model.feature_importances_
    }).sort_values('importance', ascending=False)
    
    print(f"\n[INFO] Feature Importance (Top 5):")
    for idx, row in feature_importance.head(5).iterrows():
        print(f"   {row['feature']:20s}: {row['importance']:.4f}")
    
    # Performance warnings
    if accuracy < 0.8:
        print(f"\n[WARNING] Warning: Accuracy is below 80%. Consider:")
        print(f"   - Collecting more training data")
        print(f"   - Engineering additional features")
        print(f"   - Tuning hyperparameters")
    
    if roc_auc < 0.85:
        print(f"\n[WARNING] Warning: ROC-AUC is below 0.85. Model may struggle with risk separation.")


def save_model(model, scaler, model_path=MODEL_OUTPUT_PATH, scaler_path=SCALER_OUTPUT_PATH):
    """
    Save trained model and scaler to disk.
    
    Args:
        model: Trained classifier
        scaler: Fitted scaler
        model_path (str): Output path for model
        scaler_path (str): Output path for scaler
    """
    try:
        joblib.dump(model, model_path)
        joblib.dump(scaler, scaler_path)
        
        model_size = os.path.getsize(model_path) / 1024  # KB
        scaler_size = os.path.getsize(scaler_path) / 1024  # KB
        
        print(f"\n[INFO] Model Saved Successfully:")
        print(f"   Model: {model_path} ({model_size:.2f} KB)")
        print(f"   Scaler: {scaler_path} ({scaler_size:.2f} KB)")
    except Exception as e:
        print(f"\n[ERROR] Error saving model: {str(e)}", file=sys.stderr)
        raise


def main():
    """
    Main training pipeline execution.
    """
    print("=" * 70)
    print("   BLOCKCHAIN WALLET RISK PREDICTION - MODEL TRAINING")
    print("=" * 70)
    
    try:
        # 1. Load data
        df = load_data(DATA_PATH)
        
        # 2. Preprocess
        X_train, X_test, y_train, y_test, scaler, feature_names = preprocess_data(df)
        
        # 3. Train model
        model = train_model(X_train, y_train)
        
        # 4. Evaluate
        evaluate_model(model, X_test, y_test, feature_names)
        
        # 5. Save
        save_model(model, scaler)
        
        print("\n" + "=" * 70)
        print("   [SUCCESS] Training Pipeline Completed Successfully!")
        print("=" * 70)
        print(f"\nNext Steps:")
        print(f"  1. Test predictions: python predict.py")
        print(f"  2. Integrate with Node.js backend")
        print(f"  3. Monitor model performance in production")
        
    except Exception as e:
        print(f"\n[ERROR] Training failed: {str(e)}", file=sys.stderr)
        import traceback
        traceback.print_exc()
        sys.exit(1)


if __name__ == "__main__":
    main()
