from flask import Flask, render_template, request, redirect, session, jsonify
import sqlite3
import json
import time
from datetime import datetime
from google import genai

app = Flask(__name__)
app.secret_key = "ai_interview_secret"

# Set GEMINI_API_KEY in your environment before running.
client = genai.Client()


# =========================
# DATABASE
# =========================

def get_db():
    return sqlite3.connect("users.db")


def create_table():
    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            name TEXT,
            email TEXT UNIQUE,
            password TEXT
        )
    """)

    cur.execute("""
        CREATE TABLE IF NOT EXISTS interviews (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_name TEXT,
            score INTEGER,
            category TEXT,
            date_time TEXT
        )
    """)

    cur.execute("""
        CREATE TABLE IF NOT EXISTS gd_reports (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_name TEXT,
            topic TEXT,
            communication INTEGER,
            relevance INTEGER,
            quality INTEGER,
            repetition INTEGER,
            counter_point INTEGER,
            english INTEGER,
            overall INTEGER,
            feedback TEXT,
            tips TEXT,
            date_time TEXT
        )
    """)

    conn.commit()
    conn.close()


create_table()


def logged_in():
    return "user" in session


def get_json():
    return request.get_json(silent=True) or {}


# =========================
# HOME
# =========================

@app.route("/")
def home():
    if not logged_in():
        return redirect("/login")

    return render_template("index.html")


# =========================
# DASHBOARD
# =========================

@app.route("/dashboard")
def dashboard():
    if not logged_in():
        return redirect("/login")

    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        SELECT COUNT(*), AVG(score), MAX(score)
        FROM interviews
        WHERE user_name=?
    """, (session["user"],))

    stats = cur.fetchone()

    cur.execute("""
        SELECT category, score, date_time
        FROM interviews
        WHERE user_name=?
        ORDER BY id DESC
    """, (session["user"],))

    history = cur.fetchall()
    conn.close()

    return render_template(
        "dashboard.html",
        total=stats[0] or 0,
        average=round(stats[1] or 0),
        best=stats[2] or 0,
        history=history
    )


# =========================
# INTERVIEW PAGE
# =========================

@app.route("/interview")
def interview():
    if not logged_in():
        return redirect("/login")

    return render_template("interview.html")


# =========================
# GD PAGE
# =========================

@app.route("/gd")
def gd():
    if not logged_in():
        return redirect("/login")

    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        SELECT COUNT(*), AVG(overall), MAX(overall)
        FROM gd_reports
        WHERE user_name=?
    """, (session["user"],))

    stats = cur.fetchone()

    cur.execute("""
        SELECT topic, overall, date_time
        FROM gd_reports
        WHERE user_name=?
        ORDER BY id DESC
        LIMIT 5
    """, (session["user"],))

    recent_reports = cur.fetchall()
    conn.close()

    return render_template(
        "gd.html",
        total_gds=stats[0] or 0,
        average_score=round(stats[1] or 0),
        best_score=stats[2] or 0,
        recent_reports=recent_reports
    )


# =========================
# GD PERFORMANCE PAGE
# =========================

@app.route("/gd_performance")
def gd_performance():
    if not logged_in():
        return redirect("/login")

    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        SELECT
            topic,
            communication,
            relevance,
            quality,
            repetition,
            counter_point,
            english,
            overall,
            feedback,
            tips,
            date_time
        FROM gd_reports
        WHERE user_name=?
        ORDER BY id DESC
    """, (session["user"],))

    reports = cur.fetchall()
    conn.close()

    return render_template(
        "gd_performance.html",
        reports=reports
    )


# =========================
# AI INTERVIEW FEEDBACK
# =========================

@app.route("/ai_feedback", methods=["POST"])
def ai_feedback():
    if not logged_in():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    data = get_json()

    category = data.get("category", "General")
    answers = data.get("answers", [])
    questions = data.get("questions", [])

    if not isinstance(answers, list) or not answers:
        return jsonify({
            "success": False,
            "message": "No answers received."
        }), 400

    prompt = f"""
You are a professional interview evaluator.

Interview Category: {category}

Evaluate:
1. Communication skills
2. Answer relevance
3. Confidence and clarity
4. Problem-solving
5. Technical knowledge, if relevant
6. Overall performance

Give a realistic score from 0 to 100.
Use professional, simple English.
Mention strengths and areas for improvement.
Do not use emojis.

Interview Answers:
"""

    for i, answer in enumerate(answers):
        question = (
            questions[i]
            if i < len(questions)
            else "Interview Question"
        )

        prompt += f"""
Question {i + 1}:
{question}

Candidate Answer:
{answer}

"""

    prompt += """
Return a report using this structure:

Score: XX/100

INTERVIEW EVALUATION

Overall Performance:
Write a professional summary in 3-4 sentences.

Communication Skills:
Evaluate clarity, confidence, grammar and expression.

Answer Quality:
Evaluate relevance, clarity and structure.

Technical Knowledge:
Evaluate technical understanding where applicable.
If the interview is HR-based, mention that technical knowledge
was not the primary focus.

Strengths:
1. Specific strength.
2. Specific strength.
3. Specific strength.

Areas for Improvement:
1. Specific improvement.
2. Specific improvement.
3. Specific improvement.

Recommendations:
1. Practical recommendation.
2. Practical recommendation.
3. Practical recommendation.

Final Assessment:
Write a short professional conclusion.
"""

    try:
        response = client.models.generate_content(
            model="gemini-3.6-flash",
            contents=prompt
        )

        feedback = (response.text or "").strip()

        if not feedback:
            raise ValueError("Empty AI response")

        return jsonify({
            "success": True,
            "feedback": feedback
        })

    except Exception as error:
        print("INTERVIEW AI ERROR:", repr(error))

        return jsonify({
            "success": False,
            "message": "AI feedback could not be generated. Please try again."
        }), 503


# =========================
# AI GD CHAT - ALEX & PRIYA
# =========================

@app.route("/gd_chat", methods=["POST"])
def gd_chat():
    if not logged_in():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    try:
        data = get_json()

        topic = str(data.get("topic", "")).strip()
        conversation = data.get("conversation", [])

        if not topic:
            return jsonify({
                "success": False,
                "message": "Topic is required."
            }), 400

        if not isinstance(conversation, list):
            conversation = []

        # Alternate between Alex and Priya.
        ai_count = sum(
            1 for item in conversation
            if isinstance(item, dict)
            and item.get("speaker") in ("Alex", "Priya")
        )

        speaker = "Alex" if ai_count % 2 == 0 else "Priya"

        lines = []

        for item in conversation:
            if isinstance(item, dict):
                name = item.get("speaker", "Participant")
                message = item.get("message", "")
                lines.append(f"{name}: {message}")

        transcript = "\n".join(lines)

        prompt = f"""
You are {speaker}, a college student in a real group discussion.

Topic: {topic}

Conversation so far:
{transcript}

Instructions:
- Give your own opinion.
- Respond to the latest point.
- You may agree or disagree politely.
- Add a new reason, example, or counterpoint.
- Use simple, natural English.
- Write 2-3 short sentences, around 25-45 words.
- Avoid repeating previous points.
- Stay focused on the topic.
- Act as a participant, not an interviewer or evaluator.
- Return only your spoken response.
"""

        models = [
            "gemini-3.5-flash-lite",
            "gemini-3.1-flash-lite"
        ]

        last_error = None

        for model in models:
            for attempt in range(2):
                try:
                    print(
                        f"GD CHAT {model}, "
                        f"attempt {attempt + 1}, speaker={speaker}"
                    )

                    response = client.models.generate_content(
                        model=model,
                        contents=prompt
                    )

                    message = (response.text or "").strip()

                    if not message:
                        raise ValueError("Empty AI response")

                    return jsonify({
                        "success": True,
                        "speaker": speaker,
                        "message": message
                    })

                except Exception as error:
                    last_error = error
                    print("GD CHAT ERROR:", repr(error))

                    if attempt == 0:
                        time.sleep(2)

        print("GD CHAT FINAL ERROR:", repr(last_error))

        return jsonify({
            "success": False,
            "message": "AI is temporarily unavailable. Please try again."
        }), 503

    except Exception as error:
        print("GD CHAT SERVER ERROR:", repr(error))

        return jsonify({
            "success": False,
            "message": "Server error while processing GD."
        }), 500


# =========================
# GD AI FEEDBACK
# =========================

@app.route("/gd_feedback", methods=["POST"])
def gd_feedback():
    if not logged_in():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    try:
        data = get_json()

        topic = str(data.get("topic", "")).strip()
        answers = data.get("answers", [])

        if not topic or not isinstance(answers, list) or not answers:
            return jsonify({
                "success": False,
                "message": "Topic and answers are required."
            }), 400

        answers_text = "\n".join(
            f"Point {i}: {answer}"
            for i, answer in enumerate(answers, 1)
        )

        prompt = f"""
Evaluate ONLY the student's group discussion answers.

Topic:
{topic}

Student's answers:
{answers_text}

Give scores from 0 to 100 for:
communication, relevance, quality, repetition, counter_point, english.

A higher repetition score means LESS repetition.
Be realistic and use only the available evidence.
Give short feedback and 2 or 3 practical tips.

Return only valid JSON without markdown:
{{
  "communication": 80,
  "relevance": 80,
  "quality": 80,
  "repetition": 80,
  "counter_point": 80,
  "english": 80,
  "feedback": "Short feedback",
  "tips": "Tip 1. Tip 2. Tip 3."
}}
"""

        models = [
            "gemini-3.6-flash",
            "gemini-3.5-flash-lite",
            "gemini-3.1-flash-lite"
        ]

        result = None
        last_error = None

        for model in models:
            for attempt in range(2):
                try:
                    print(
                        f"GD FEEDBACK {model}, "
                        f"attempt {attempt + 1}"
                    )

                    response = client.models.generate_content(
                        model=model,
                        contents=prompt
                    )

                    result_text = (response.text or "").strip()
                    result_text = (
                        result_text
                        .replace("```json", "")
                        .replace("```", "")
                        .strip()
                    )

                    start = result_text.find("{")
                    end = result_text.rfind("}")

                    if start == -1 or end == -1:
                        raise ValueError("AI did not return JSON")

                    parsed = json.loads(result_text[start:end + 1])

                    required_keys = [
                        "communication",
                        "relevance",
                        "quality",
                        "repetition",
                        "counter_point",
                        "english"
                    ]

                    if any(key not in parsed for key in required_keys):
                        raise ValueError("Missing score field")

                    result = parsed
                    break

                except Exception as error:
                    last_error = error
                    print("GD FEEDBACK ERROR:", repr(error))

                    if attempt == 0:
                        time.sleep(2)

            if result is not None:
                break

        if result is not None:

            def get_score(key):
                try:
                    value = int(float(result.get(key, 0)))
                    return max(0, min(100, value))
                except (TypeError, ValueError):
                    return 0

            communication = get_score("communication")
            relevance = get_score("relevance")
            quality = get_score("quality")
            repetition = get_score("repetition")
            counter_point = get_score("counter_point")
            english = get_score("english")

            feedback = str(result.get(
                "feedback",
                "Keep practicing your GD skills."
            ))

            tips = str(result.get(
                "tips",
                "Speak clearly. Add examples. Practice counterpoints."
            ))

            evaluation_type = "AI"

        else:
            print("GD FEEDBACK FALLBACK:", repr(last_error))

            answer_count = len(answers)

            total_words = sum(
                len(str(answer).split())
                for answer in answers
            )

            unique_answers = len(set(
                str(answer).lower().strip()
                for answer in answers
            ))

            communication = min(90, 50 + answer_count * 5)
            relevance = 75
            quality = min(90, 55 + min(total_words, 35))

            repetition = (
                85 if unique_answers == answer_count else 65
            )

            counter_point = 60
            english = min(90, 55 + min(total_words // 5, 30))

            feedback = (
                "You participated actively. Add stronger examples "
                "and respond directly to other participants to "
                "improve your discussion."
            )

            tips = (
                "Add examples. Use short, clear sentences. "
                "Practice agreeing and disagreeing with reasons."
            )

            evaluation_type = "Basic"

        overall = round((
            communication
            + relevance
            + quality
            + repetition
            + counter_point
            + english
        ) / 6)

        date_time = datetime.now().strftime("%d-%m-%Y %I:%M %p")

        conn = get_db()
        cur = conn.cursor()

        cur.execute("""
            INSERT INTO gd_reports (
                user_name,
                topic,
                communication,
                relevance,
                quality,
                repetition,
                counter_point,
                english,
                overall,
                feedback,
                tips,
                date_time
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            session["user"],
            topic,
            communication,
            relevance,
            quality,
            repetition,
            counter_point,
            english,
            overall,
            feedback,
            tips,
            date_time
        ))

        conn.commit()
        report_id = cur.lastrowid
        conn.close()

        print("GD REPORT SAVED:", report_id, "for", session["user"])

        return jsonify({
            "success": True,
            "saved": True,
            "report_id": report_id,
            "evaluation_type": evaluation_type,
            "communication": communication,
            "relevance": relevance,
            "quality": quality,
            "repetition": repetition,
            "counter_point": counter_point,
            "english": english,
            "overall": overall,
            "feedback": feedback,
            "tips": tips
        })

    except Exception as error:
        print("GD FEEDBACK SERVER ERROR:", repr(error))

        return jsonify({
            "success": False,
            "message": "GD report could not be saved."
        }), 500


# =========================
# SAVE INTERVIEW SCORE
# =========================

@app.route("/save_score", methods=["POST"])
def save_score():
    if not logged_in():
        return jsonify({
            "success": False,
            "message": "Please login first."
        }), 401

    data = get_json()

    try:
        score = int(data.get("score", 0))
        score = max(0, min(100, score))
    except (TypeError, ValueError):
        score = 0

    category = str(data.get("category", "General"))
    date_time = datetime.now().strftime("%d-%m-%Y %I:%M %p")

    conn = get_db()
    cur = conn.cursor()

    cur.execute("""
        INSERT INTO interviews (
            user_name, score, category, date_time
        )
        VALUES (?, ?, ?, ?)
    """, (
        session["user"],
        score,
        category,
        date_time
    ))

    conn.commit()
    conn.close()

    return jsonify({"success": True})


# =========================
# REGISTER
# =========================

@app.route("/register", methods=["GET", "POST"])
def register():
    if request.method == "POST":
        name = request.form.get("name", "").strip()
        email = request.form.get("email", "").strip()
        password = request.form.get("password", "")

        if not name or not email or not password:
            return "Please fill in all fields.", 400

        conn = get_db()

        try:
            cur = conn.cursor()

            cur.execute("""
                INSERT INTO users (name, email, password)
                VALUES (?, ?, ?)
            """, (name, email, password))

            conn.commit()
            return redirect("/login")

        except sqlite3.IntegrityError:
            return "Email already registered!", 409

        finally:
            conn.close()

    return render_template("register.html")


# =========================
# LOGIN
# =========================

@app.route("/login", methods=["GET", "POST"])
def login():
    if "user" in session:
        return redirect("/")

    if request.method == "POST":
        email = request.form.get("email", "").strip()
        password = request.form.get("password", "")

        conn = get_db()
        cur = conn.cursor()

        cur.execute("""
            SELECT id, name, email, password
            FROM users
            WHERE email=? AND password=?
        """, (email, password))

        user = cur.fetchone()
        conn.close()

        if user:
            session["user"] = user[1]
            return redirect("/")

        return "Invalid Email or Password!", 401

    return render_template("login.html")


# =========================
# LOGOUT
# =========================

@app.route("/logout")
def logout():
    session.pop("user", None)
    return redirect("/login")


# =========================
# RUN APP
# =========================

if __name__ == "__main__":
    app.run(debug=True)