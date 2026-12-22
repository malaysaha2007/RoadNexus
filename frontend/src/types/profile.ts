export type Contact = { name?:string; phone: string; email: string };
export type Profile = {
  name: string;
  phone: string;
  email: string;
  contacts: Contact[];
  vehicleType: string;
  vehicleName: string;
  vehicleNumber: string;
  vehicleColor: string;
  permanentAddress: string;
  temporaryAddress: string;
  photo: string;
};

export type StoredProfile = Partial<Profile> & { emergencyPhone?: string; emergencyEmail?: string };

export function suggestedName(email: string) {
  return email.split("@")[0].split("+")[0].replace(/[^a-zA-Z]+/g, " ").trim()
    .replace(/\b\w/g, letter => letter.toUpperCase()).slice(0, 80);
}

export function initialProfile(email = "", data?: StoredProfile | null): Profile {
  return {
    name: data?.name || suggestedName(email), email, phone: data?.phone ?? "", photo: data?.photo ?? "",
    contacts: data?.contacts ?? [{ phone: data?.emergencyPhone ?? "", email: data?.emergencyEmail ?? "" }],
    vehicleType: data?.vehicleType ?? "", vehicleName: data?.vehicleName ?? "",
    vehicleNumber: data?.vehicleNumber ?? "", vehicleColor: data?.vehicleColor ?? "",
    permanentAddress: data?.permanentAddress ?? "", temporaryAddress: data?.temporaryAddress ?? "",
  };
}

export const validEmail = (value: string) => /^[a-z0-9_+.-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(value)
  && !value.includes("..") && !value.startsWith(".") && !value.includes(".@") && value.split("@")[0].length <= 64;
const validPhone = (phone: string) => /^[6-9]\d{9}$/.test(phone);
function canonical(email: string) {
  const [local, domain] = email.toLowerCase().split("@");
  return ["gmail.com", "googlemail.com"].includes(domain)
    ? local.split("+")[0].replace(/\./g, "") + "@gmail.com" : email.toLowerCase();
}

export function validateStep(p: Profile, step: number) {
  if (step === 0) {
    if (!validEmail(p.email)) return "Enter a valid personal email address.";
    if (!p.name.trim()) return "Enter your full name.";
    if (!validPhone(p.phone)) return "Enter your 10-digit Indian mobile number.";
  }
  if (step === 1) {
    const phones = new Set([p.phone]), emails = new Set([canonical(p.email)]);
    for (const [i, c] of p.contacts.entries()) {
      if (!i && (!c.phone || !c.email)) return "Add both a phone and email for your first contact.";
      if (!c.phone && !c.email) return "Add a phone or email for contact " + (i + 1) + ", or remove it.";
      if (c.phone && !validPhone(c.phone)) return "Check the mobile number for contact " + (i + 1) + ".";
      if (c.email && !validEmail(c.email)) return "Check the email for contact " + (i + 1) + ".";
      if (phones.has(c.phone) || emails.has(canonical(c.email))) return "Use distinct phone numbers and emails for each person.";
      if (c.phone) phones.add(c.phone);
      if (c.email) emails.add(canonical(c.email));
    }
  }
  if (step === 2) {
    if (!p.vehicleType || !p.vehicleName.trim() || !p.vehicleColor.trim()) return "Add your vehicle type, name and color.";
    if (p.vehicleNumber.trim().length < 5) return "Enter a valid registration number.";
  }
  if (step === 3 && (!p.permanentAddress.trim() || !p.temporaryAddress.trim())) return "Complete both addresses.";
}
