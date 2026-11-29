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
