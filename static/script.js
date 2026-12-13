const questionSets = {

    HR: [
        "Tell me about yourself.",
        "What are your strengths?",
        "What are your weaknesses?",
        "Why should we hire you?",
        "Where do you see yourself in 5 years?",
        "Why do you want to work for our company?",
        "How do you handle pressure?",
        "How do you work in a team?",
        "Tell me about a challenge you faced.",
        "What are your career goals?"
    ],

    Technical: [
        "What is a programming language?",
        "What is OOP?",
        "What is a database?",
        "What is the difference between frontend and backend?",
        "What is an API?",
        "What is HTML?",
        "What is CSS?",
        "What is JavaScript?",
        "What is Git and GitHub?",
        "What is the difference between SQL and NoSQL?"
    ],

    Python: [
        "What is Python?",
        "What are Python data types?",
        "What is a list in Python?",
        "What is a function in Python?",
        "What is the difference between list and tuple?",
        "What is a dictionary in Python?",
        "What is a loop in Python?",
        "What is exception handling?",
        "What is a Python module?",
        "What is the difference between == and is?"
    ],

    Java: [
        "What is Java?",
        "What is OOP in Java?",
        "What is inheritance?",
        "What is method overloading?",
        "What is the difference between JDK, JRE and JVM?",
        "What is a class and object?",
        "What is method overriding?",
        "What is encapsulation?",
        "What is polymorphism?",
        "What is an interface in Java?"
    ],

    General: [
        "Tell me about yourself.",
        "What are your career goals?",
        "What motivates you?",
        "How do you handle pressure?",
        "Why do you want this job?",
        "What are your strengths?",
        "What are your weaknesses?",
        "How do you manage your time?",
        "How do you handle failure?",
        "Why should we hire you?"
    ]

};


let questions = [];
let currentQuestion = 0;
let answers = [];
let scores = [];

let timeLeft = 60;
let timerInterval = null;


/* SELECT CATEGORY */

function selectCategory(category, card) {

    document.getElementById("category").value =
        category;

    const cards =
        document.querySelectorAll(".category-card");

    cards.forEach(function (item) {

        item.classList.remove("active");

    });

    card.classList.add("active");
}


/* START INTERVIEW */

function startInterview() {

    const category =
        document.getElementById("category").value;

    questions = questionSets[category];

    currentQuestion = 0;
    answers = [];
    scores = [];

    document.querySelector(".category-section").scrollIntoView({
        behavior: "smooth"
    });

    document.getElementById("interviewArea").style.display =
        "block";

    const totalQuestions =
        document.getElementById("totalQuestions");

    if (totalQuestions) {

        totalQuestions.innerText =
            questions.length;
    }

    loadQuestion();
}


/* LOAD QUESTION */

function loadQuestion() {

    document.getElementById("question").innerText =
        questions[currentQuestion];

    document.getElementById("questionNumber").innerText =
        currentQuestion + 1;

    const totalQuestions =
        document.getElementById("totalQuestions");

    if (totalQuestions) {

        totalQuestions.innerText =
            questions.length;
    }

    document.getElementById("answer").value = "";

    document.getElementById("result").innerHTML = "";

    startTimer();

}


/* TIMER */

function startTimer() {

    clearInterval(timerInterval);

    timeLeft = 60;

    document.getElementById("timer").innerText =
        timeLeft;

    timerInterval = setInterval(function () {

        timeLeft--;

        document.getElementById("timer").innerText =
            timeLeft;

        if (timeLeft <= 0) {

            clearInterval(timerInterval);

            autoNextQuestion();
        }

    }, 1000);
}


/* AUTO NEXT */

function autoNextQuestion() {

    const answer =
        document.getElementById("answer").value.trim();

    if (answer !== "") {

        calculateScore();

    } else {

        scores[currentQuestion] = 0;
        answers[currentQuestion] = "";
    }


    if (currentQuestion < questions.length - 1) {

        currentQuestion++;

        loadQuestion();

    } else {

        showResult();
    }
}


/* CALCULATE BASIC SCORE */

function calculateScore() {

    const answer =
        document.getElementById("answer").value.trim();

    if (answer === "") {

        scores[currentQuestion] = 0;

        return;
    }

    answers[currentQuestion] = answer;

    let score;

    if (answer.length < 30) {

        score = 5;

    } else if (answer.length < 80) {

        score = 8;

    } else {

        score = 10;
    }

    scores[currentQuestion] = score;
}


/* SUBMIT ANSWER */

function submitAnswer() {

    const answer =
        document.getElementById("answer").value.trim();

    const result =
        document.getElementById("result");

    if (answer === "") {

        result.innerHTML =
            "⚠️ Please write or speak your answer!";

        result.style.color = "red";

        return;
    }

    calculateScore();

    const score =
        scores[currentQuestion];

    let feedback;

    if (score === 5) {

        feedback =
            "⚠️ Your answer is too short. Try to explain more.";

        result.style.color = "orange";

    } else if (score === 8) {

        feedback =
            "👍 Good answer! Add more examples and details.";

        result.style.color = "#2563eb";

    } else {

        feedback =
            "🌟 Good answer! Well explained.";

        result.style.color = "green";
    }

    result.innerHTML =
        `${feedback}<br><strong>Basic Score: ${score}/10</strong>`;
}


/* NEXT QUESTION */

function nextQuestion() {

    const answer =
        document.getElementById("answer").value.trim();

    const result =
        document.getElementById("result");

    if (answer === "") {

        result.innerHTML =
            "⚠️ Please answer the question first!";

        result.style.color = "red";

        return;
    }

    calculateScore();

    clearInterval(timerInterval);

    if (currentQuestion < questions.length - 1) {

        currentQuestion++;

        loadQuestion();

    } else {

        showResult();
    }
}


/* QUESTION VOICE */

function speakQuestion() {
    window.speechSynthesis.cancel();

    const question = document.getElementById("question").innerText;

    const speech = new SpeechSynthesisUtterance(question);
    speech.lang = "en-US";
    speech.rate = 0.9;

    window.speechSynthesis.speak(speech);
}


/* VOICE ANSWER */

function startVoice() {

    const SpeechRecognition =
        window.SpeechRecognition ||
        window.webkitSpeechRecognition;

    if (!SpeechRecognition) {

        alert(
            "Voice recognition is not supported. Please use Google Chrome."
        );

        return;
    }

    const recognition =
        new SpeechRecognition();

    recognition.lang = "en-US";

    recognition.interimResults = false;

    recognition.start();


    recognition.onstart = function () {

        const result =
            document.getElementById("result");

        result.innerHTML =
            "🎤 Listening... Please speak.";

        result.style.color =
            "#2563eb";
    };


    recognition.onresult = function (event) {

        const voiceAnswer =
            event.results[0][0].transcript;

        document.getElementById("answer").value =
            voiceAnswer;

        const result =
            document.getElementById("result");

        result.innerHTML =
            "✅ Voice recorded successfully!";

        result.style.color =
            "green";
    };


    recognition.onerror = function () {

        const result =
            document.getElementById("result");

        result.innerHTML =
            "❌ Voice recognition failed. Please try again.";

        result.style.color =
            "red";
    };
}


/* SHOW RESULT + GEMINI AI */

function showResult() {

    clearInterval(timerInterval);

    window.speechSynthesis.cancel();


    const categoryElement =
        document.getElementById("category");

    const category =
        categoryElement
            ? categoryElement.value
            : "General";


    const resultArea =
        document.getElementById("interviewArea");


    resultArea.innerHTML = `

        <div class="final-result">

            <h1>🤖 AI is analyzing your interview...</h1>

            <p>
                Please wait while Gemini evaluates
                your answers.
            </p>

            <div class="ai-loading">
                ⏳ Generating AI feedback...
            </div>

        </div>

    `;


    fetch("/ai_feedback", {

        method: "POST",

        headers: {
            "Content-Type": "application/json"
        },

        body: JSON.stringify({

            category: category,

            questions: questions,

            answers: answers

        })

    })

    .then(function (response) {

        if (!response.ok) {

            throw new Error(
                "AI feedback request failed"
            );
        }

        return response.json();

    })

    .then(function (data) {

        if (!data.success) {

            throw new Error(
                data.message || "AI feedback failed"
            );
        }


        const feedback =
            data.feedback;


        let aiScore = extractScore(feedback);


        if (aiScore === null) {

            aiScore =
                calculateBasicTotal();

        }


        displayAIResult(
            category,
            aiScore,
            feedback
        );


        saveScore(
            aiScore,
            category
        );

    })

    .catch(function (error) {

        console.error("Gemini Error:", error);


        const basicScore =
            calculateBasicTotal();


        displayAIResult(

            category,

            basicScore,

            "Gemini AI feedback could not be generated right now. Your basic interview score is shown below."

        );


        saveScore(
            basicScore,
            category
        );

    });
}


/* EXTRACT AI SCORE */

function extractScore(feedback) {

    const match =
        feedback.match(
            /Score\s*:\s*(\d{1,3})\s*\/\s*100/i
        );

    if (!match) {

        return null;
    }

    let score =
        parseInt(match[1]);

    if (score < 0) {
        score = 0;
    }

    if (score > 100) {
        score = 100;
    }

    return score;
}


/* BASIC FALLBACK SCORE */

function calculateBasicTotal() {

    let total = 0;

    scores.forEach(function (score) {

        total += score || 0;

    });

    return total;
}


/* DISPLAY AI RESULT */

function displayAIResult(
    category,
    score,
    feedback
) {

    const resultArea =
        document.getElementById("interviewArea");


    let scoreMessage;


    if (score >= 80) {

        scoreMessage =
            "🌟 Excellent performance!";

    } else if (score >= 60) {

        scoreMessage =
            "👍 Good performance! Keep practicing.";

    } else {

        scoreMessage =
            "💪 Keep practicing and improve your answers.";
    }


    resultArea.innerHTML = `

        <div class="final-result">

            <h1>
                🎉 Interview Completed!
            </h1>

            <h2>
                Your AI Score: ${score}/100
            </h2>

            <p>
                🎯 Category: ${category}
            </p>

            <h3>
                ${scoreMessage}
            </h3>


            <div class="ai-feedback-box">

                <h2>
                    🤖 Gemini AI Feedback
                </h2>

                <div class="ai-feedback-text">
                    ${formatFeedback(feedback)}
                </div>

            </div>


            <p id="saveStatus">
                💾 Saving your score...
            </p>

        </div>

    `;
}


/* FORMAT AI FEEDBACK */

function formatFeedback(text) {

    return text
        .replace(
            /\n/g,
            "<br>"
        )
        .replace(
            /Strengths:/gi,
            "<strong>💪 Strengths:</strong>"
        )
        .replace(
            /Weaknesses:/gi,
            "<strong>⚠️ Weaknesses:</strong>"
        )
        .replace(
            /Improvement Tips:/gi,
            "<strong>💡 Improvement Tips:</strong>"
        )
        .replace(
            /Overall Feedback:/gi,
            "<strong>📝 Overall Feedback:</strong>"
        );
}


/* SAVE SCORE */

function saveScore(score, category) {

    fetch("/save_score", {

        method: "POST",

        headers: {

            "Content-Type":
                "application/json"

        },

        body: JSON.stringify({

            score: score,

            category: category

        })

    })

    .then(function (response) {

        if (!response.ok) {

            throw new Error(
                "Score could not be saved"
            );
        }

        return response.json();

    })

    .then(function (data) {

        const saveStatus =
            document.getElementById("saveStatus");


        if (!saveStatus) {
            return;
        }


        if (data.success) {

            saveStatus.innerHTML = `

                <span style="color: green;">
                    ✅ Score saved successfully!
                </span>

                <br><br>

                <a href="/interview"
                   class="btn">
                    🔄 Try Again
                </a>

                <br><br>

                <a href="/dashboard"
                   class="nav-btn">
                    📊 Back to Dashboard
                </a>

            `;

        } else {

            saveStatus.innerHTML = `

                <span style="color: red;">
                    ❌ Score could not be saved.
                </span>

            `;
        }

    })

    .catch(function (error) {

        console.error(
            "Save Score Error:",
            error
        );

    });
}