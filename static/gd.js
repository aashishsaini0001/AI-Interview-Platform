let gdTopic = "";
let userMessages = [];
let conversation = [];
let isSending = false;

// QUICK TOPICS
function setGDTopic(topic) {
    const topicInput = document.getElementById("topic");
    if (topicInput) {
        topicInput.value = topic;
        topicInput.focus();
    }
}

// START GD
function startGD() {
    const topicInput = document.getElementById("topic");
    const topic = topicInput ? topicInput.value.trim() : "";

    if (!topic) {
        alert("Please enter a GD topic.");
        return;
    }

    const gdArea = document.getElementById("gdArea");
    const topicBox = document.getElementById("topicBox");
    const discussionBox = document.getElementById("discussionBox");
    const topicTitle = document.getElementById("topicTitle");
    const gdResult = document.getElementById("gdResult");

    if (!gdArea || !topicBox || !discussionBox || !topicTitle) {
        alert("GD page elements are missing. Please check gd.html.");
        return;
    }

    gdTopic = topic;
    userMessages = [];
    conversation = [];
    isSending = false;

    discussionBox.innerHTML = "";

    if (gdResult) {
        gdResult.style.display = "none";
    }

    topicBox.style.display = "none";
    gdArea.style.display = "block";
    topicTitle.textContent = gdTopic;

    const openingMessage =
        "Let's discuss " + gdTopic + ". What is your opinion?";

    addAIMessage("Alex", openingMessage);

    conversation.push({
        speaker: "Alex",
        message: openingMessage
    });

    gdArea.scrollIntoView({ behavior: "smooth", block: "start" });
}

// ADD AI MESSAGE
function addAIMessage(name, text) {
    const box = document.getElementById("discussionBox");
    if (!box) return;

    const message = document.createElement("div");
    message.className = "message ai-message";

    const nameElement = document.createElement("strong");
    nameElement.textContent = name;

    const textElement = document.createElement("p");
    textElement.textContent = text;

    message.appendChild(nameElement);
    message.appendChild(textElement);
    box.appendChild(message);

    box.scrollTop = box.scrollHeight;
}

// ADD USER MESSAGE
function addUserMessage(text) {
    const box = document.getElementById("discussionBox");
    if (!box) return;

    const message = document.createElement("div");
    message.className = "message user-message";

    const nameElement = document.createElement("strong");
    nameElement.textContent = "You";

    const textElement = document.createElement("p");
    textElement.textContent = text;

    message.appendChild(nameElement);
    message.appendChild(textElement);
    box.appendChild(message);

    box.scrollTop = box.scrollHeight;
}

// SEND GD ANSWER
async function sendGDAnswer() {
    if (isSending) return;

    const answerBox = document.getElementById("gdAnswer");
    if (!answerBox) return;

    const answer = answerBox.value.trim();

    if (!answer) {
        alert("Please enter your opinion.");
        return;
    }

    isSending = true;

    const sendButton = document.querySelector(".send-btn");
    if (sendButton) sendButton.disabled = true;

    addUserMessage(answer);
    userMessages.push(answer);

    conversation.push({
        speaker: "You",
        message: answer
    });

    answerBox.value = "";

    const thinking = document.createElement("div");
    thinking.className = "message ai-message";
    thinking.id = "thinkingMessage";
    thinking.textContent = "Alex and Priya are discussing...";

    const box = document.getElementById("discussionBox");
    if (box) box.appendChild(thinking);

    try {
        const response = await fetch("/gd_chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                topic: gdTopic,
                conversation: conversation
            })
        });

        const data = await response.json();

        const thinkingMessage = document.getElementById("thinkingMessage");
        if (thinkingMessage) thinkingMessage.remove();

        if (!response.ok || !data.success) {
            addAIMessage(
                "AI Participant",
                data.message || "AI response could not be generated."
            );
            return;
        }

        const speaker = data.speaker || "Alex";
        addAIMessage(speaker, data.message);

        conversation.push({
            speaker: speaker,
            message: data.message
        });

    } catch (error) {
        const thinkingMessage = document.getElementById("thinkingMessage");
        if (thinkingMessage) thinkingMessage.remove();

        addAIMessage(
            "AI Participant",
            "Connection error. Please try again."
        );

        console.error("GD CHAT ERROR:", error);

    } finally {
        isSending = false;
        if (sendButton) sendButton.disabled = false;
        answerBox.focus();
    }
}

// VOICE INPUT
function startGDVoice() {
    const SpeechRecognition =
        window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
        alert("Voice recognition is not supported. Please type your answer.");
        return;
    }

    const recognition = new SpeechRecognition();
    const button = document.querySelector(".voice-btn");

    recognition.lang = "en-IN";
    recognition.continuous = false;
    recognition.interimResults = false;

    recognition.onstart = function () {
        if (button) {
            button.textContent = "🎙️ Listening...";
            button.disabled = true;
        }
    };

    recognition.onresult = function (event) {
        document.getElementById("gdAnswer").value =
            event.results[0][0].transcript;
    };

    recognition.onerror = function (event) {
        console.error("VOICE ERROR:", event.error);
        if (event.error !== "no-speech" && event.error !== "aborted") {
            alert("Voice input failed. Please try again.");
        }
    };

    recognition.onend = function () {
        if (button) {
            button.textContent = "🎤 Speak";
            button.disabled = false;
        }
    };

    recognition.start();
}

// END GD
async function endGD() {
    if (isSending) {
        alert("Please wait for the AI response to finish.");
        return;
    }

    if (userMessages.length === 0) {
        alert("Please participate in the discussion first.");
        return;
    }

    const gdArea = document.getElementById("gdArea");
    const result = document.getElementById("gdResult");

    if (!gdArea || !result) return;

    gdArea.style.display = "none";
    result.style.display = "block";

    document.getElementById("resultTopic").textContent = gdTopic;
    document.getElementById("aiFeedback").textContent =
        "AI is evaluating your GD performance...";
    document.getElementById("improvementTips").textContent = "Please wait...";

    result.scrollIntoView({ behavior: "smooth", block: "start" });

    try {
        const response = await fetch("/gd_feedback", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                topic: gdTopic,
                answers: userMessages
            })
        });

        const data = await response.json();

        console.log("GD FEEDBACK RESPONSE:", data);

        if (!response.ok || !data.success) {
            document.getElementById("aiFeedback").textContent =
                data.message || "GD feedback could not be generated.";
            document.getElementById("improvementTips").textContent =
                "Please try again.";
            return;
        }

        document.getElementById("communicationScore").textContent = data.communication;
        document.getElementById("relevanceScore").textContent = data.relevance;
        document.getElementById("qualityScore").textContent = data.quality;
        document.getElementById("repetitionScore").textContent = data.repetition;
        document.getElementById("counterScore").textContent = data.counter_point;
        document.getElementById("englishScore").textContent = data.english;
        document.getElementById("overallScore").textContent = data.overall;

        document.getElementById("aiFeedback").textContent =
            data.feedback || "No feedback received.";
        document.getElementById("improvementTips").textContent =
            data.tips || "No improvement tips received.";

    } catch (error) {
        console.error("GD FEEDBACK ERROR:", error);
        document.getElementById("aiFeedback").textContent =
            "Error while generating the report. Please try again.";
        document.getElementById("improvementTips").textContent =
            "Check your Flask terminal and try again.";
    }
}
