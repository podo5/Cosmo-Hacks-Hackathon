"use client";

import { useRef, useState } from "react";
import { Bot, MessageCircle, Send } from "lucide-react";

const RESPONSES: Record<string, string> = {
  "what is Sorum":
    "Sorum is your school's all-in-one community app: a campus feed, clubs, teams, events, private chats, a personal calendar, and five campus services — SmartCanteen, FeedbackHub, VolunteerHub, Lost & Found and Knowledge Exchange.",
  "smart canteen":
    "SmartCanteen lets you pre-order from today's menu. Open Canteen, add items, choose a pickup slot and place the order. You get a QR pickup ticket, and you pay at the counter. You can cancel while an order is still being prepared.",
  canteen:
    "SmartCanteen lets you pre-order from today's menu. Open Canteen, add items, choose a pickup slot and place the order. You get a QR pickup ticket, and you pay at the counter. You can cancel while an order is still being prepared.",
  feedbackhub:
    "FeedbackHub is where you raise issues or ideas for the school. Post with a category, optionally anonymously, and upvote classmates' posts. The student council reviews items, replies and marks them resolved.",
  "how to give feedback":
    "Open FeedbackHub, fill in the 'Share feedback' form, pick a category, and tick 'Post anonymously' if you prefer. The council can respond publicly on the post.",
  volunteerhub:
    "VolunteerHub lists service opportunities from clubs and the school. Sign up for a shift, withdraw before it starts, and completed hours are counted automatically on your profile.",
  "how to volunteer":
    "Open VolunteerHub, browse the Upcoming tab and press 'Sign up' on a role. Hours are added to your service record once the shift date passes. Club leaders and the council can also post new opportunities.",
  "lost and found":
    "Lost & Found lets you post items you lost or found, with an optional photo. Use the tabs to filter, search by item or place, message the owner through chat, and mark an item resolved when it's returned.",
  "lost & found":
    "Lost & Found lets you post items you lost or found, with an optional photo. Use the tabs to filter, search by item or place, message the owner through chat, and mark an item resolved when it's returned.",
  "knowledge exchange":
    "Knowledge Exchange is the school's academic resource-sharing platform: Study Notes, Solved Papers & Answer Sheets, Books & Textbooks, Question Bank & Practice, and Ask a Senior. Students share notes, completed papers and practice questions so juniors can learn from seniors. You can search, filter by subject, download, bookmark, mark resources helpful and report anything unsafe.",
  "book exchange":
    "Knowledge Exchange includes a Books & Textbooks section. List a book to lend, donate or exchange, add its condition and an optional photo, then message the owner to arrange a handover. Mark it sold or relist it any time.",
  books:
    "Knowledge Exchange includes a Books & Textbooks section. List a book to lend, donate or exchange, add its condition and an optional photo, then message the owner to arrange a handover. Mark it sold or relist it any time.",
  "study notes":
    "Study Notes is part of Knowledge Exchange. Upload handwritten or digital notes, chapter summaries, revision sheets, formula sheets or mind maps — as a PDF or image. Each upload shows your subject and grade so juniors know who shared it.",
  "solved papers":
    "Solved Papers & Answer Sheets lets you share previously completed tests, returned exam scripts and worked solutions. Only upload previously completed or legitimately released work, never leaked upcoming exams, and remove personal details first.",
  "question bank":
    "Question Bank & Practice is for worksheets, revision exercises, sample papers and self-made quizzes. Organise them by subject, grade and topic so others can find them.",
  "ask a senior":
    "Ask a Senior lets you request a resource from students in higher grades. Post what you need with the subject and grade, and a senior can share an existing resource or upload a new one. Mark the request fulfilled once you have it.",
  "how to upload resource":
    "Open Knowledge Exchange → Upload resource. Choose the category, add a title, subject, chapter and description, attach a PDF or image (up to 2 MB), add tags and publish. Your grade is taken from your profile automatically.",
  "how to download resource":
    "Open a resource and press Download — the file opens or saves, and the download count updates. You can also Save (bookmark) resources and mark them Helpful.",
  "how to bookmark":
    "Press Save on any resource card or detail page to bookmark it, and press again to remove it. Bookmarks help you revisit notes later.",
  "how to join club":
    "Go to Communities → pick a club → click 'Join'. The leader will approve your request. You'll get a notification when approved!",
  "how to register event":
    "Go to Events → open an event → click 'Register'. Some events need organiser approval and capacity is enforced, so register early. You can add an event to your calendar too.",
  "how to create team":
    "Go to Teams → 'Recruit for your own team' → fill in the details and publish. Other students can apply, and you accept or reject applicants.",
  "how to message":
    "Go to Chats → pick a person → type and send. You can attach photos, PDFs, small files and voice notes. Chats are private to the two participants, and you can mark a conversation read or all read.",
  voice:
    "In a chat, tap the microphone button to record a voice note, then send it. Voice notes, photos and small files all appear in the conversation history.",
  attachment:
    "Chats and posts accept photos, PDFs, documents and small files. In chats you can also record voice notes. Allowed photo types are PNG, JPEG, WebP and GIF — SVG and HTML uploads are blocked for safety.",
  "read receipt":
    "Read receipts are off by default. Turn them on in Settings if you want the other person to see when you've read their message.",
  "how to follow":
    "Visit someone's profile → click 'Follow'. You'll see follower and following counts on profiles.",
  "how to block":
    "Visit someone's profile → click 'Block'. Blocking stops messages in both directions until you unblock them, and hides the Message button.",
  "how to add calendar":
    "Go to Calendar → fill in the form with title, date, colour and privacy → add it. Private dates are visible only to you; public dates show for the whole school. You can also add any event to your calendar.",
  "how to settings":
    "Open Settings in the sidebar. You can change light/dark theme, font size, colour-blind modes, high contrast, reduced motion, screen-reader mode, read receipts and grade visibility. There's also an AI voice profile option.",
  "how to profile":
    "Click your avatar or 'Profile' in the sidebar. Edit your bio, skills, interests and profile photo. Every person's name around the app links to their profile.",
  "how to threads":
    "Open a club and choose the Threads tab. Leaders can start threads and choose members-only or public visibility, plus whether members or only leaders can reply.",
  "how to post":
    "Use the composer on the home feed. Add text, a photo, a file or a link, choose a post type, and publish. You can also post as a club if you're its leader.",
  "how to report":
    "Use the report option on a post, profile or message. Reports go to the student council, who review and resolve them.",
  achievements:
    "Achievements appear on student profiles as badges, alongside roles, clubs and verified volunteer hours.",
  "how to search":
    "Use the search bar at the top. It searches people, clubs, events and posts. Open Saved in the sidebar to revisit bookmarked posts.",
  help: "I can help with: the home feed, clubs, teams, events, chats and attachments, calendar, SmartCanteen, FeedbackHub, VolunteerHub, Lost & Found, Knowledge Exchange (notes, solved papers, books, question bank, Ask a Senior), settings, accessibility, profile, threads, search, reports and achievements. Just ask!",
};

function getResponse(input: string): string {
  const lower = input.toLowerCase();
  for (const [key, value] of Object.entries(RESPONSES)) {
    if (lower.includes(key)) return value;
  }
  if (/\b(hi|hello|hey)\b/.test(lower)) {
    return "Hi there! 👋 I'm Sorum's helper bot. Ask me anything about using the app. Type 'help' for a list of topics.";
  }
  if (/\b(thanks|thank you|cheers)\b/.test(lower)) {
    return "You're welcome! Let me know if you need anything else. 😊";
  }
  return "I'm not sure about that yet. Try asking about SmartCanteen, FeedbackHub, VolunteerHub, Lost & Found, Knowledge Exchange, chats, events, clubs, teams, calendar or settings — or type 'help' for the full list.";
}

const SUGGESTIONS = ["What is Sorum?", "SmartCanteen", "How to message", "Knowledge Exchange"];

export default function Chatbot() {
  const [messages, setMessages] = useState<{ role: "user" | "bot"; text: string }[]>([
    {
      role: "bot",
      text: "Hi! 👋 I'm your Sorum assistant. Ask me anything about using the app. Type 'help' for topics.",
    },
  ]);
  const [input, setInput] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  const ask = (text: string) => {
    const userMsg = text.trim();
    if (!userMsg) return;
    setMessages((prev) => [...prev, { role: "user", text: userMsg }]);
    setInput("");
    window.setTimeout(() => {
      setMessages((prev) => [...prev, { role: "bot", text: getResponse(userMsg) }]);
      window.requestAnimationFrame(() => {
        const log = logRef.current;
        if (log) log.scrollTop = log.scrollHeight;
      });
    }, 350);
  };

  return (
    <div className="flex flex-col">
      <div className="flex items-center gap-2 bg-gradient-to-r from-blue-600 to-violet-600 px-4 py-3 font-bold text-white">
        <Bot className="h-5 w-5" />
        <span>Sorum Assistant</span>
      </div>

      <div
        ref={logRef}
        className="max-h-80 min-h-64 flex-1 space-y-2 overflow-y-auto p-3"
        role="log"
        aria-live="polite"
        aria-label="Assistant conversation"
      >
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed ${
                m.role === "user" ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-800"
              }`}
            >
              {m.text}
            </div>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 border-t border-slate-200 px-3 pt-2">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => ask(s)}
            className="rounded-full border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-brand"
          >
            {s}
          </button>
        ))}
      </div>

      <div className="flex gap-2 p-3">
        <input
          ref={inputRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              ask(input);
            }
          }}
          placeholder="Ask me anything…"
          aria-label="Ask the assistant"
          className="flex-1 rounded-full border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30"
        />
        <button
          type="button"
          onClick={() => ask(input)}
          aria-label="Send message to assistant"
          className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-600 text-white transition hover:bg-blue-500"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
      <p className="flex items-center gap-1.5 border-t border-slate-100 px-3 py-2 text-[10px] text-slate-400">
        <MessageCircle className="h-3 w-3" /> Answers come from a built-in help guide, not a live person.
      </p>
    </div>
  );
}
