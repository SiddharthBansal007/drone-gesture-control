import pandas as pd
import numpy as np
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import LabelEncoder
from sklearn.metrics import classification_report, confusion_matrix
import tensorflow as tf
from tensorflow import keras
import matplotlib.pyplot as plt
import seaborn as sns
import os

# ── 1. Load Data ──
df = pd.read_csv(os.path.join(os.path.dirname(__file__), '..', 'data', 'gesture_data.csv'))

X = df.drop('label', axis=1).values  # (3200, 63) — landmark features
y_raw = df['label'].values            # (3200,)   — gesture names

# ── 2. Encode Labels ──
# Convert string labels → integers → one-hot vectors
encoder = LabelEncoder()
y_int = encoder.fit_transform(y_raw)          # "fist" → 0, "index_up" → 1, etc.
y = keras.utils.to_categorical(y_int)          # 0 → [1,0,0,0,0,0,0,0]

num_classes = y.shape[1]
print(f"Classes: {list(encoder.classes_)}")
print(f"Features: {X.shape[1]}, Classes: {num_classes}")

# ── 3. Train/Test Split ──
X_train, X_test, y_train, y_test = train_test_split(
    X, y, test_size=0.2, random_state=42, stratify=y_int
)
print(f"Train: {X_train.shape[0]}, Test: {X_test.shape[0]}")

# ── 4. Build MLP Model ──
model = keras.Sequential([
    keras.layers.Input(shape=(63,)),             # 21 landmarks × 3 coords
    keras.layers.Dense(128, activation='relu'),  # Hidden layer 1
    keras.layers.Dropout(0.3),                   # Prevent overfitting
    keras.layers.Dense(64, activation='relu'),   # Hidden layer 2
    keras.layers.Dropout(0.3),
    keras.layers.Dense(num_classes, activation='softmax')  # Output: probability per gesture
])

model.compile(
    optimizer=keras.optimizers.Adam(learning_rate=0.001),
    loss='categorical_crossentropy',
    metrics=['accuracy']
)

model.summary()

# ── 5. Train ──
history = model.fit(
    X_train, y_train,
    epochs=50,
    batch_size=32,
    validation_split=0.2,       # 20% of training data used for validation
    callbacks=[
        keras.callbacks.EarlyStopping(patience=10, restore_best_weights=True)
    ]
)

# ── 6. Evaluate ──
test_loss, test_acc = model.evaluate(X_test, y_test)
print(f"\nTest Accuracy: {test_acc:.4f}")

# Predictions for detailed metrics
y_pred = model.predict(X_test)
y_pred_classes = np.argmax(y_pred, axis=1)
y_true_classes = np.argmax(y_test, axis=1)

# Classification report (precision, recall, F1 per gesture)
print("\n── Classification Report ──")
print(classification_report(y_true_classes, y_pred_classes, target_names=encoder.classes_))

# ── 7. Confusion Matrix ──
cm = confusion_matrix(y_true_classes, y_pred_classes)
plt.figure(figsize=(10, 8))
sns.heatmap(cm, annot=True, fmt='d', cmap='Blues',
            xticklabels=encoder.classes_, yticklabels=encoder.classes_)
plt.xlabel('Predicted')
plt.ylabel('Actual')
plt.title(f'Confusion Matrix — Test Accuracy: {test_acc:.2%}')
plt.tight_layout()
plt.savefig(os.path.join(os.path.dirname(__file__), '..', 'models', 'confusion_matrix.png'))
plt.show()

# ── 8. Training History Plot ──
fig, (ax1, ax2) = plt.subplots(1, 2, figsize=(12, 4))

ax1.plot(history.history['accuracy'], label='Train')
ax1.plot(history.history['val_accuracy'], label='Validation')
ax1.set_title('Accuracy')
ax1.legend()

ax2.plot(history.history['loss'], label='Train')
ax2.plot(history.history['val_loss'], label='Validation')
ax2.set_title('Loss')
ax2.legend()

plt.tight_layout()
plt.savefig(os.path.join(os.path.dirname(__file__), '..', 'models', 'training_history.png'))
plt.show()

# ── 9. Save Model + Label Encoder ──
model.save(os.path.join(os.path.dirname(__file__), '..', 'models', 'gesture_model.h5'))
np.save(os.path.join(os.path.dirname(__file__), '..', 'models', 'label_classes.npy'), encoder.classes_)
print("\nModel saved to models/gesture_model.h5")
print("Labels saved to models/label_classes.npy")
