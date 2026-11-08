import { describe, expect, it } from "vitest";
import {
  approvalError,
  canPostInThread,
  canSeeThread,
  checkInError,
  isBlockedBy,
  isBlockedEitherWay,
  isConversationParticipant,
  isEventFull,
  isVolunteerFull,
  membershipOutcome,
  orgCapacityReached,
  orgRosterError,
  pickForPromotion,
  promotionMessage,
  registrationError,
  registrationOutcome,
  seatsTaken,
  uploadError,
  volunteerOutcome,
  volunteerSlotsTaken,
  waitlistEntries,
} from "./policy";
import type { CanteenItem } from "./types";
import {
  LIMITS,
  MAX_POST_UPLOAD,
  MAX_SERVICE_IMAGE,
  VOICE_DATA_URL,
  dataUrlMime,
  safeRedirect,
  validateAvatar,
  validateHttpUrl,
  validateServicePhoto,
} from "./validation";
import { priceCart } from "./canteen";
const DAY = 86_400_000;

describe("direct-message privacy", () => {
  it("only lets participants read a conversation", () => {
    expect(isConversationParticipant(["u_a", "u_b"], "u_a")).toBe(true);
    expect(isConversationParticipant(["u_a", "u_b"], "u_eve")).toBe(false);
    expect(isConversationParticipant(undefined, "u_a")).toBe(false);
  });
});

describe("blocking", () => {
  const blocked = [{ blockerId: "u_b", blockedId: "u_a" }];

  it("detects a one-way block", () => {
    expect(isBlockedBy(blocked, "u_b", "u_a")).toBe(true);
    expect(isBlockedBy(blocked, "u_a", "u_b")).toBe(false);
  });

  it("detects a block in either direction", () => {
    expect(isBlockedEitherWay(blocked, "u_a", "u_b")).toBe(true);
    expect(isBlockedEitherWay(blocked, "u_b", "u_a")).toBe(true);
    expect(isBlockedEitherWay(blocked, "u_a", "u_c")).toBe(false);
  });
});

describe("event capacity and deadlines", () => {
  const now = 1_700_000_000_000;
  const event = {
    status: "open" as const,
    startsAt: now + 5 * DAY,
    endsAt: now + 5 * DAY + 2 * 3_600_000,
    regDeadline: now + 3 * DAY,
    capacity: 2,
    approvalRequired: false as const,
  };

  it("allows registration while there is room", () => {
    expect(registrationError(event, [{ status: "approved" }], now)).toBeNull();
  });

  it("waitlists instead of rejecting when approved + pending fill capacity", () => {
    expect(registrationOutcome(event, [{ status: "approved" }, { status: "pending" }], now)).toEqual({
      ok: true,
      status: "waitlisted",
    });
  });

  it("assigns the right status to new registrations (approval flow)", () => {
    expect(
      registrationOutcome({ ...event, approvalRequired: false }, [{ status: "waitlisted" }], now),
    ).toEqual({ ok: true, status: "approved" });
    expect(
      registrationOutcome({ ...event, approvalRequired: true }, [{ status: "waitlisted" }], now),
    ).toEqual({ ok: true, status: "pending" });
  });

  it("ignores cancelled or rejected registrations when counting", () => {
    expect(
      registrationError(
        event,
        [{ status: "approved" }, { status: "cancelled" }, { status: "rejected" }],
        now,
      ),
    ).toBeNull();
  });

  it("rejects after the registration deadline", () => {
    expect(registrationError(event, [], now + 4 * DAY)).toBe("The registration deadline has passed.");
  });

  it("rejects once the event has started", () => {
    expect(registrationError(event, [], now + 6 * DAY)).toBe("This event has already started.");
  });

  it("rejects a closed event", () => {
    expect(registrationError({ ...event, status: "closed" }, [], now)).toBe(
      "Registration is closed for this event.",
    );
  });
});

describe("waitlist ordering and promotion", () => {
  it("returns only waitlisted entries in FIFO order", () => {
    const entries = [
      { id: "a", status: "approved", createdAt: 3 },
      { id: "b", status: "waitlisted", createdAt: 2 },
      { id: "c", status: "waitlisted", createdAt: 1 },
      { id: "d", status: "cancelled", createdAt: 0 },
    ];
    expect(waitlistEntries(entries, (e) => e.createdAt).map((e) => e.id)).toEqual(["c", "b"]);
    expect(pickForPromotion(entries, (e) => e.createdAt)?.id).toBe("c");
  });

  it("picks nothing from an empty waitlist", () => {
    expect(
      pickForPromotion([{ id: "a", status: "approved", createdAt: 1 }], (e) => e.createdAt),
    ).toBeUndefined();
  });
});

describe("waitlist promotion notification", () => {
  it("confirms the spot when the promoted status is approved", () => {
    expect(promotionMessage("Debate Tournament", "approved")).toEqual({
      title: "Spot confirmed 🎉",
      body: "A place just opened up for Debate Tournament — you're off the waitlist and in.",
    });
  });

  it("says the spot awaits approval when the promoted status is pending", () => {
    const message = promotionMessage("Debate Tournament", "pending");
    expect(message.title).toBe("A spot opened up");
    expect(message.body).toBe(
      "A place opened up for Debate Tournament. Your spot is reserved and is waiting for the organiser's approval.",
    );
  });
});

describe("volunteer capacity", () => {
  it("counts only confirmed signups toward slots", () => {
    const signups = [
      { status: "confirmed" as const },
      { status: "waitlisted" as const },
      { status: "withdrawn" as const },
    ];
    expect(volunteerSlotsTaken(signups)).toBe(1);
    expect(isVolunteerFull({ slots: 2 }, signups)).toBe(false);
    expect(isVolunteerFull({ slots: 1 }, signups)).toBe(true);
  });

  it("queues new volunteers once slots are full", () => {
    const signups = [{ status: "confirmed" as const }];
    expect(volunteerOutcome({ slots: 2 }, signups)).toBe("confirmed");
    expect(volunteerOutcome({ slots: 1 }, signups)).toBe("waitlisted");
  });
});

describe("club roster capacity", () => {
  it("treats clubs without a cap as never full", () => {
    expect(orgCapacityReached({}, 999)).toBe(false);
  });

  it("marks the roster full and routes new requests to the waitlist", () => {
    expect(orgCapacityReached({ memberCapacity: 2 }, 2)).toBe(true);
    expect(orgCapacityReached({ memberCapacity: 2 }, 1)).toBe(false);
    expect(membershipOutcome({ memberCapacity: 2 }, 2)).toBe("waitlisted");
    expect(membershipOutcome({ memberCapacity: 2 }, 1)).toBe("pending");
  });

  it("blocks manual approvals while the roster is full", () => {
    expect(orgRosterError({ memberCapacity: 2 }, 2)).toContain("roster is full");
    expect(orgRosterError({ memberCapacity: 2 }, 1)).toBeNull();
  });
});

describe("seat counting and approvals", () => {
  const event = { capacity: 2 };

  it("counts pending registrations toward capacity for new registrations", () => {
    const regs = [{ status: "approved" as const }, { status: "pending" as const }];
    expect(seatsTaken(regs)).toBe(2);
    expect(isEventFull(event, regs)).toBe(true);
  });

  it("ignores cancelled and rejected registrations", () => {
    const regs = [
      { status: "approved" as const },
      { status: "cancelled" as const },
      { status: "rejected" as const },
    ];
    expect(seatsTaken(regs)).toBe(1);
    expect(isEventFull(event, regs)).toBe(false);
  });

  it("approves a pending registration when only capacity - 1 seats are taken", () => {
    expect(approvalError(event, [{ status: "approved" }])).toBeNull();
  });

  it("does not let a pending seat block approval", () => {
    expect(approvalError(event, [{ status: "pending" }, { status: "pending" }])).toBeNull();
  });

  it("refuses to approve when approved registrations already fill capacity", () => {
    expect(approvalError(event, [{ status: "approved" }, { status: "approved" }])).toMatch(/full/);
  });
});

describe("event check-in", () => {
  const now = 1_700_000_000_000;
  const event = {
    startsAt: now + 30 * 60_000,
    endsAt: now + 3 * 3_600_000,
    checkInToken: "secret12",
  };
  const approved = { status: "approved" as const };

  it("rejects a wrong token", () => {
    expect(checkInError({ event, token: "nope", registration: approved, now })).toBe(
      "Invalid check-in code.",
    );
  });

  it("rejects before the check-in window opens", () => {
    const later = { ...event, startsAt: now + 3 * 3_600_000, endsAt: now + 5 * 3_600_000 };
    expect(checkInError({ event: later, token: "secret12", registration: approved, now })).toMatch(/1 hour/);
  });

  it("rejects after the event ends", () => {
    const past = { ...event, startsAt: now - 4 * 3_600_000, endsAt: now - 2 * 3_600_000 };
    expect(checkInError({ event: past, token: "secret12", registration: approved, now })).toMatch(/ended/);
  });

  it("rejects a registration that is not approved", () => {
    expect(checkInError({ event, token: "secret12", registration: { status: "pending" }, now })).toMatch(
      /not approved/,
    );
  });

  it("rejects when there is no registration", () => {
    expect(checkInError({ event, token: "secret12", registration: undefined, now })).toMatch(
      /not registered/,
    );
  });

  it("rejects an attendee who is already checked in", () => {
    expect(
      checkInError({
        event,
        token: "secret12",
        registration: { status: "approved", checkedInAt: now - 1_000 },
        now,
      }),
    ).toBe("Already checked in.");
  });

  it("allows check-in inside the window", () => {
    expect(checkInError({ event, token: "secret12", registration: approved, now })).toBeNull();
  });
});

describe("thread visibility and posting policy", () => {
  const membersOnly = { visibility: "members" as const, postPolicy: "members" as const };
  const adminOnly = { visibility: "public" as const, postPolicy: "adminOnly" as const };

  it("hides members-only threads from outsiders", () => {
    expect(canSeeThread(membersOnly, { isLeader: false, isMember: false })).toBe(false);
    expect(canSeeThread(membersOnly, { isLeader: false, isMember: true })).toBe(true);
    expect(canSeeThread(membersOnly, { isLeader: true, isMember: false })).toBe(true);
  });

  it("shows public threads to everyone", () => {
    expect(canSeeThread({ visibility: "public" }, { isLeader: false, isMember: false })).toBe(true);
  });

  it("blocks replies in admin-only threads for non-leaders", () => {
    expect(canPostInThread(adminOnly, { isLeader: false, isMember: true })).toBe(false);
    expect(canPostInThread(adminOnly, { isLeader: true, isMember: false })).toBe(true);
  });

  it("blocks outsiders from replying in members-only threads", () => {
    expect(canPostInThread(membersOnly, { isLeader: false, isMember: false })).toBe(false);
  });
});

describe("upload validation", () => {
  it("accepts allowlisted images, PDFs, audio and documents", () => {
    expect(uploadError(1024, "image/png", MAX_POST_UPLOAD)).toBeNull();
    expect(uploadError(1024, "application/pdf", MAX_POST_UPLOAD)).toBeNull();
    expect(uploadError(1024, "audio/webm", MAX_POST_UPLOAD)).toBeNull();
    expect(uploadError(1024, "text/plain", MAX_POST_UPLOAD)).toBeNull();
    expect(
      uploadError(
        1024,
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        MAX_POST_UPLOAD,
      ),
    ).toBeNull();
  });

  it("rejects SVG, HTML and unknown types", () => {
    expect(uploadError(1024, "image/svg+xml", MAX_POST_UPLOAD)).toMatch(/SVG and HTML/);
    expect(uploadError(1024, "text/html", MAX_POST_UPLOAD)).toMatch(/SVG and HTML/);
    expect(uploadError(1024, "application/x-msdownload", MAX_POST_UPLOAD)).toMatch(/isn't supported/);
  });

  it("rejects oversized and empty files", () => {
    expect(uploadError(MAX_POST_UPLOAD + 1, "image/png", MAX_POST_UPLOAD)).toMatch(/limit is/);
    expect(uploadError(0, "image/png", MAX_POST_UPLOAD)).toMatch(/empty/);
  });
});

describe("links, avatars and redirects", () => {
  it("accepts http(s) links only", () => {
    expect(validateHttpUrl("https://example.com").ok).toBe(true);
    expect(validateHttpUrl("http://example.com").ok).toBe(true);
    expect(validateHttpUrl("javascript:alert(1)").ok).toBe(false);
    expect(validateHttpUrl("not a url").ok).toBe(false);
  });

  it("restricts avatars to https or small PNG/JPEG/WebP data URLs", () => {
    expect(validateAvatar("https://example.com/me.jpg").ok).toBe(true);
    expect(validateAvatar("data:image/svg+xml;base64,PHN2Zz4=").ok).toBe(false);
    expect(validateAvatar("data:text/html;base64,PGgxPg==").ok).toBe(false);
    expect(validateAvatar("data:image/png;base64,iVBORw0KGgo=").ok).toBe(true);
  });

  it("blocks open redirects", () => {
    expect(safeRedirect("/messages/conv_1")).toBe("/messages/conv_1");
    expect(safeRedirect("//evil.example")).toBe("/messages");
    expect(safeRedirect("https://evil.example")).toBe("/messages");
    expect(safeRedirect("/\\evil.example")).toBe("/messages");
  });

  it("exposes the documented input limits", () => {
    expect(LIMITS.post).toBe(2000);
    expect(LIMITS.comment).toBe(500);
    expect(LIMITS.message).toBe(2000);
    expect(LIMITS.bio).toBe(500);
  });
});

describe("voice note data URLs", () => {
  it("accepts the codec parameters MediaRecorder adds", () => {
    expect(VOICE_DATA_URL.test("data:audio/webm;codecs=opus;base64,AAAA")).toBe(true);
    expect(VOICE_DATA_URL.test("data:audio/ogg;codecs=opus;base64,AAAA")).toBe(true);
    expect(VOICE_DATA_URL.test("data:audio/webm;base64,AAAA")).toBe(true);
  });

  it("rejects non-audio payloads", () => {
    expect(VOICE_DATA_URL.test("data:image/png;base64,AAAA")).toBe(false);
    expect(VOICE_DATA_URL.test("data:text/html;base64,AAAA")).toBe(false);
  });

  it("normalises the MIME type", () => {
    expect(dataUrlMime("data:audio/webm;codecs=opus;base64,AAAA")).toBe("audio/webm");
    expect(dataUrlMime("data:image/png;base64,AAAA")).toBe("image/png");
    expect(dataUrlMime("https://example.com/a.png")).toBe("");
  });
});

function makeCanteenItem(overrides: Partial<CanteenItem>): CanteenItem {
  return {
    id: "ci_test",
    name: "Test item",
    description: "",
    price: 10,
    category: "snacks",
    emoji: "🍽️",
    available: true,
    veg: true,
    photo: "",
    ingredients: [],
    process: "",
    ...overrides,
  };
}

describe("canteen cart pricing", () => {
  const menu = [
    makeCanteenItem({ id: "ci_1", name: "Dosa", price: 70, category: "breakfast", emoji: "🥞" }),
    makeCanteenItem({ id: "ci_2", name: "Chai", price: 20, category: "drinks", emoji: "☕" }),
    makeCanteenItem({ id: "ci_3", name: "Sold out", price: 50, available: false, emoji: "🍫" }),
  ];

  it("prices items from the menu, ignoring any client-supplied price", () => {
    const result = priceCart(menu, JSON.stringify([{ itemId: "ci_1", qty: 2, price: 1 }]));
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.total).toBe(140);
      expect(result.lines[0].price).toBe(70);
      expect(result.lines[0].qty).toBe(2);
    }
  });

  it("caps quantities and merges duplicate lines", () => {
    const result = priceCart(
      menu,
      JSON.stringify([
        { itemId: "ci_1", qty: 8 },
        { itemId: "ci_1", qty: 8 },
      ]),
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.lines).toHaveLength(1);
      expect(result.lines[0].qty).toBe(10);
      expect(result.total).toBe(700);
    }
  });

  it("rejects unknown, unavailable and malformed carts", () => {
    expect(priceCart(menu, JSON.stringify([{ itemId: "nope", qty: 1 }])).ok).toBe(false);
    expect(priceCart(menu, JSON.stringify([{ itemId: "ci_3", qty: 1 }])).ok).toBe(false);
    expect(priceCart(menu, "not json").ok).toBe(false);
    expect(priceCart(menu, "[]").ok).toBe(false);
    expect(priceCart(menu, JSON.stringify([{ itemId: "ci_1", qty: 0 }])).ok).toBe(false);
  });
});

describe("service listing photos", () => {
  it("accepts https image links and small raster data URLs", () => {
    expect(validateServicePhoto("https://example.com/book.jpg").ok).toBe(true);
    expect(validateServicePhoto("").ok).toBe(true);
    expect(validateServicePhoto("data:image/png;base64,iVBORw0KGgo=").ok).toBe(true);
    expect(validateServicePhoto("data:image/webp;base64,UklGRg==").ok).toBe(true);
  });

  it("rejects insecure links, script payloads and oversized data", () => {
    expect(validateServicePhoto("http://example.com/a.png").ok).toBe(false);
    expect(validateServicePhoto("javascript:alert(1)").ok).toBe(false);
    expect(validateServicePhoto("data:image/svg+xml;base64,PHN2Zz4=").ok).toBe(false);
    expect(validateServicePhoto("data:text/html;base64,PGgxPg==").ok).toBe(false);
    const oversized = "data:image/png;base64," + "A".repeat(Math.ceil((MAX_SERVICE_IMAGE * 4) / 3) + 16);
    expect(validateServicePhoto(oversized).ok).toBe(false);
  });
});
