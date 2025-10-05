""" This file contains the code for the chatbot response. """

# Importing the required libraries and model
import nltk
import pickle
import numpy as np
import json
import random
from nltk.stem import WordNetLemmatizer
from keras.models import load_model
from googletrans import Translator  # Import Translator from googletrans module
from flask import Flask
from flask_socketio import SocketIO, emit

# ----------------------------------------------------------------
# Ensure NLTK resources are available
# ----------------------------------------------------------------
for resource in ["punkt", "punkt_tab", "wordnet", "omw-1.4"]:
    try:
        nltk.data.find(resource)
    except LookupError:
        nltk.download(resource)

# ----------------------------------------------------------------
# Load model and data
# ----------------------------------------------------------------
lemma = WordNetLemmatizer()
model = load_model("model.h5")
intents = json.loads(open("intents.json").read())
words = pickle.load(open("word.pkl", "rb"))
classes = pickle.load(open("class.pkl", "rb"))

# ----------------------------------------------------------------
# Preprocessing functions
# ----------------------------------------------------------------
def clean_up_sentence(sentence):
    """Tokenize and lemmatize a sentence."""
    sentence_words = nltk.word_tokenize(sentence)
    return [lemma.lemmatize(word.lower()) for word in sentence_words]


def bow(sentence, words, show_details=True):
    """Convert sentence into bag-of-words array."""
    sentence_words = clean_up_sentence(sentence)
    cltn = np.zeros(len(words), dtype=np.float32)
    for word in sentence_words:
        for i, w in enumerate(words):
            if w == word:
                cltn[i] = 1
                if show_details:
                    print(f"Found '{w}' in bag")
    return cltn


def predict_class(sentence, model):
    """Predict intent class for given sentence."""
    l = bow(sentence, words, show_details=False)
    res = model.predict(np.array([l]))[0]

    ERROR_THRESHOLD = 0.25
    results = [(i, j) for i, j in enumerate(res) if j > ERROR_THRESHOLD]
    results.sort(key=lambda x: x[1], reverse=True)

    return [{"intent": classes[k[0]], "probability": str(k[1])} for k in results]


def getResponse(ints, intents_json):
    """Get random response from predicted intent."""
    if not ints:
        return "I'm not sure I understood that."
    tag = ints[0]["intent"]
    for i in intents_json["intents"]:
        if i["tag"] == tag:
            return random.choice(i["responses"])
    return "Sorry, I don't have a response for that."

# ----------------------------------------------------------------
# Translation helper
# ----------------------------------------------------------------
def translate_message(message, source_language, target_language="en"):
    """Translate message safely with fallback to original text."""
    try:
        translator = Translator()
        return translator.translate(
            message, src=source_language, dest=target_language
        ).text
    except Exception as e:
        print(f"[Translation error] {e}")
        return message  # fallback to original

# ----------------------------------------------------------------
# Chatbot pipeline
# ----------------------------------------------------------------
def chatbotResponse(msg, source_language):
    """Full chatbot pipeline: translate -> predict -> respond -> translate back."""
    translated_msg = translate_message(msg, source_language)
    ints = predict_class(translated_msg, model)
    res = getResponse(ints, intents)
    translated_response = translate_message(res, "en", source_language)
    return translated_response

# ----------------------------------------------------------------
# Flask + SocketIO app
# ----------------------------------------------------------------
app = Flask(__name__)
app.config["SECRET_KEY"] = "secret!"
app.static_folder = "static"
socketio = SocketIO(app, cors_allowed_origins="*")


@socketio.on("message")
def handle_message(data):
    source_language = data.get("language", "en")
    response = chatbotResponse(data["message"], source_language)
    print("[Bot]:", response)
    emit("recv_message", response)


# ----------------------------------------------------------------
# Run server
# ----------------------------------------------------------------
if __name__ == "__main__":
    socketio.run(app, debug=True)
