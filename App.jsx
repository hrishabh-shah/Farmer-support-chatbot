// Main Application File for KrishiMitra Chatbot

import React, { useState, useEffect, useRef, useMemo } from "react";
import { io } from "socket.io-client";

// Assets
import sendIcon from "./assets/send.svg";
import micIcon from "./assets/mic.svg";
import speakerIcon from "./assets/speaker.svg";
import fileIcon from "./assets/file.svg";
import backgroundPhoto from "./assets/bg.jpeg";
import farmGif from "./assets/farm.gif";

// Dropdown suggestions
import { TransformedItems } from "./dropdown";

// Establish a connection to the backend server
const socket = io("http://127.0.0.1:5000");

const App = () => {
  const [text, setText] = useState("");
  const [chatMessages, setChatMessages] = useState([]);
  const [selectedLanguage, setSelectedLanguage] = useState("en");
  const [isListening, setIsListening] = useState(false);
  const bottomRef = useRef(null);

  // Generate dropdown suggestions
  const dropdownItems = useMemo(() => TransformedItems(), []);

  // Supported language options
  const languageOptions = [
    { label: "English", value: "en" },
    { label: "Punjabi", value: "pa" },
    { label: "Hindi", value: "hi" },
    { label: "Telugu", value: "te" },
    { label: "Malayalam", value: "ml" },
    { label: "Tamil", value: "ta" },
  ];

  // Emit user message to server
  const sendMessage = () => {
    if (!text.trim()) return;
    const messageObj = { message: text, self: true };
    setChatMessages((prev) => [...prev, messageObj]);

    socket.emit("message", {
      message: text,
      language: selectedLanguage,
    });

    setText("");
  };

  // Receive messages from server
  useEffect(() => {
    socket.on("recv_message", (data) => {
      const messageObj = { message: data, self: false };
      setChatMessages((prev) => [...prev, messageObj]);
    });

    return () => {
      socket.off("recv_message");
    };
  }, []);

  // Auto-scroll to the latest message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatMessages]);

  // Handle microphone input
  const handleMicClick = () => {
    if (isListening) {
      setIsListening(false);
      return;
    }

    const recognition = new (window.SpeechRecognition ||
      window.webkitSpeechRecognition)();
    recognition.lang = selectedLanguage;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onstart = () => setIsListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setChatMessages((prev) => [...prev, { message: transcript, self: true }]);

      socket.emit("message", {
        message: transcript,
        language: selectedLanguage,
      });

      setIsListening(false);
    };

    recognition.onend = () => setIsListening(false);
    recognition.onerror = (event) => {
      console.error("Speech recognition error:", event.error);
      setIsListening(false);
    };

    recognition.start();
  };

  // Speak last received message
  const speakMessage = () => {
    const lastMessage =
      chatMessages.length > 0
        ? chatMessages[chatMessages.length - 1].message
        : "";

    if (!lastMessage) return;

    const utterance = new SpeechSynthesisUtterance(lastMessage);
    utterance.lang = selectedLanguage;

    try {
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      console.error("Speech synthesis error:", error);
    }
  };

  return (
    <div
      className="App flex flex-col w-full h-screen items-center text-white"
      style={{
        backgroundImage: `url(${backgroundPhoto})`,
        backgroundSize: "cover",
        backgroundRepeat: "no-repeat",
      }}
    >
      {/* Navbar */}
      <nav className="w-full py-5 flex justify-between items-start px-8 z-20">
        {/* Left Side: GIF + Title */}
        <div className="flex items-start gap-4">
          <img
            className="h-16"
            src={farmGif}
            alt="Farm animation"
            style={{ width: "130px", height: "auto" }}
          />
          <div className="flex flex-col mt-1">
            <h1 className="text-3xl lg:text-4xl font-extrabold text-green-700 tracking-wide">
              KrishiMitra
            </h1>
            <p className="text-lg lg:text-xl font-medium text-gray-700 mt-1">
              Farmer Support Chatbot
            </p>
            <div className="w-20 h-1 bg-green-500 rounded-full mt-2"></div>
          </div>
        </div>

        {/* Right Side: Language Selection */}
        <div className="flex flex-col items-end gap-2 mt-2">
          <span className="text-gray-700 font-medium">Select Language:</span>
          <div className="flex gap-2">
            {languageOptions.map((option) => (
              <label
                key={option.value}
                className="flex items-center gap-2 cursor-pointer px-3 py-1 rounded-full 
                           transition-colors duration-200 hover:bg-blue-100"
              >
                <input
                  type="radio"
                  name="language"
                  value={option.value}
                  checked={selectedLanguage === option.value}
                  onChange={() => setSelectedLanguage(option.value)}
                  className="hidden"
                />
                <span
                  className={`text-sm font-medium ${
                    selectedLanguage === option.value
                      ? "text-blue-600 font-semibold"
                      : "text-gray-700"
                  }`}
                >
                  {option.label}
                </span>
              </label>
            ))}
          </div>
        </div>
      </nav>

      {/* Chat Section */}
      <div className="flex flex-col h-[85vh] w-full max-w-5xl bg-black/40 backdrop-blur-md z-20 rounded-3xl border-2 border-zinc-900/50">
        {/* Chat Header */}
        <div className="heading py-3 px-8 flex items-center border-b-2 border-zinc-500/30">
          <p className="ml-4 text-2xl font-anton">KrishiMitra</p>
        </div>

        {/* Chat Messages */}
        <div
          id="chatscreen"
          className="flex flex-col w-full h-full overflow-auto px-8 py-5"
        >
          <div className="max-w-3/4 py-1 px-3 font-poppins text-lg rounded-3xl bg-slate-600 text-white mr-auto my-2">
            Hey 👋, How may I assist you today?
          </div>

          {chatMessages.map((item, index) => (
            <div
              key={index}
              className={`max-w-3/4 py-1 px-3 font-poppins text-lg rounded-3xl ${
                item.self ? "bg-emerald-700 ml-auto" : "bg-slate-600 mr-auto"
              } text-white my-2`}
              dangerouslySetInnerHTML={{ __html: item.message }}
            />
          ))}
          <div ref={bottomRef} />
        </div>

        {/* Input Section */}
        <div className="flex relative w-full justify-center items-center px-4 py-3 border-t-2 border-zinc-500/30">
          {/* Dropdown Suggestions */}
          {text && (
            <div className="absolute bottom-20 w-full px-5">
              <div className="bg-slate-900 max-h-36 overflow-auto px-3 py-2 rounded-lg">
                {dropdownItems
                  .filter((item) =>
                    item.label.toLowerCase().includes(text.toLowerCase())
                  )
                  .map((itm, key) => (
                    <p
                      key={key}
                      onClick={() => setText(itm.value)}
                      className="py-2 border-b-2 border-slate-700/60 cursor-pointer hover:bg-slate-800"
                    >
                      {itm.label}
                    </p>
                  ))}
              </div>
            </div>
          )}

          {/* Message Input */}
          <input
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Type your query..."
            className="rounded-3xl w-full bg-slate-900 py-2 px-5 border-2 border-slate-700/50"
            onChange={(e) => setText(e.target.value)}
            type="text"
            value={text}
          />

          {/* Action Buttons */}
          <div className="flex ml-2">
            <button
              className="text-2xl bg-blue-400 p-2 flex justify-center items-center rounded-full ml-2"
              onClick={sendMessage}
            >
              <img className="w-7" src={sendIcon} alt="Send" />
            </button>

            <button
              className="text-2xl bg-green-400 p-2 flex justify-center items-center rounded-full ml-2"
              onClick={() => window.open("/krishimitra-schemes", "_blank")}
            >
              <img className="w-7" src={fileIcon} alt="Schemes" />
            </button>

            <button
              className="text-2xl bg-purple-400 p-2 flex justify-center items-center rounded-full ml-2"
              onClick={handleMicClick}
            >
              <img
                className="w-7"
                src={isListening ? sendIcon : micIcon}
                alt="Mic"
              />
            </button>

            <button
              className="text-2xl bg-green-400 p-2 flex justify-center items-center rounded-full ml-2"
              onClick={speakMessage}
            >
              <img className="w-7" src={speakerIcon} alt="Speaker" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default App;
