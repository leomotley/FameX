const DISPOSABLE = new Set([
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamailblock.com",
  "sharklasers.com",
  "grr.la",
  "yopmail.com",
  "tempmail.com",
  "temp-mail.org",
  "10minutemail.com",
  "trashmail.com",
  "getnada.com",
  "dispostable.com",
  "maildrop.cc",
  "fakeinbox.com",
  "mintemail.com",
  // Observed FameX bot-farm domains (legacy import; never spent)
  "txcct.com",
  "laafd.com",
  "indigobook.com",
  "vjuum.com",
  "icznn.com",
  "e-record.com",
  "ptct.net",
  "amozix.com",
  "steveix.com",
  "ezztt.com",
  "anypsd.com",
  "mocvn.com",
  "maxric.com",
  "edny.net",
  "cevipsa.com",
  "tgvis.com",
  "nuclene.com",
  "tenvil.com",
  "awgarstone.com",
  "dpptd.com",
  "rteet.com",
  "chefalicious.com",
  "taobudao.com",
]);

export function emailKey(email: string) {
  const [rawLocal, domainRaw] = email.toLowerCase().trim().split("@");
  if (!rawLocal || !domainRaw) return email.toLowerCase().trim();
  const domain = domainRaw === "googlemail.com" ? "gmail.com" : domainRaw;
  let local = rawLocal.split("+")[0] ?? rawLocal;
  if (domain === "gmail.com") local = local.replace(/\./g, "");
  return `${local}@${domain}`;
}

export function disposableEmail(email: string) {
  const domain = email.toLowerCase().trim().split("@")[1] ?? "";
  return DISPOSABLE.has(domain);
}

/** True when the account still has the automatic name from the email address, or no real name at all. */
export function placeholderName(name: string, email: string) {
  const n = name.trim();
  if (!n || n.length < 2 || /^(discord|user|customer)$/i.test(n)) return true;
  if (suspiciousSignupName(n, email)) return true;
  const rawLocal = (email.split("@")[0] || "").split("+")[0] ?? "";
  const spaced = rawLocal.replace(/[._+-]+/g, " ").trim().toLowerCase();
  const compact = rawLocal.replace(/[._+-]/g, "").toLowerCase();
  const compactName = n.toLowerCase().replace(/\s+/g, "");
  return n.toLowerCase() === spaced || compactName === compact;
}

/** Names bots use: pure digits, or email-local clones like ivy8976. */
export function suspiciousSignupName(name: string, email: string) {
  const n = name.trim();
  if (!n) return true;
  if (/^\d+$/.test(n)) return true;
  if (n.length === 1) return true;
  const local = (email.split("@")[0] || "").toLowerCase();
  if (n.toLowerCase() === local && /^[a-z]+\d{3,}$/i.test(n)) return true;
  // Random keyboard smash with almost no vowels
  if (/^[a-z]{6,14}$/i.test(n) && (n.match(/[aeiou]/gi) || []).length <= 1) return true;
  return false;
}
