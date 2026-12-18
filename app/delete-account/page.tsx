import type { Metadata } from "next";
import LegalLayout from "@/components/legal/LegalLayout";

export const metadata: Metadata = {
  title: "Delete your account | Tikkitte",
  description: "Delete a Tikkitte account in the app or by email.",
};

export default function Page() {
  return (
    <LegalLayout doc="deletion" title="Delete your account" updated="December 17, 2026">
      <div className="flex flex-col" style={{ gap: 30, fontSize: 16, lineHeight: 1.7 }}>
        <p className="m-0">
          Save your ticket emails before you delete your account. You can still use
          their QR codes at the door. You won’t see those tickets in the app again,
          even if you sign up with the same email.
        </p>
        <section>
          <h2 style={{ fontSize: 21 }}>In the app</h2>
          <p>Sign in, open Account and tap Delete account. Type DELETE and confirm.
            You’ll be signed out. You can’t undo deletion.</p>
        </section>
        <section>
          <h2 style={{ fontSize: 21 }}>By email</h2>
          <p>From the email address on your account, ask us to delete your account at{" "}
            <a className="tkh-inlink" href="mailto:admin@tikkitte.com">admin@tikkitte.com</a>.
            You can do this without the app. Organizers and admins should use this option.</p>
        </section>
        <section>
          <h2 style={{ fontSize: 21 }}>What we keep</h2>
          <p>We remove your sign-in details, profile, photo, notifications and checkout
            contact details. We keep payment, reservation and ticket records for accounting
            and admission without your name, phone number or email. This includes guest
            orders linked to your verified email.</p>
          <p>We keep order records for as long as we need them for accounting, tax and refunds.</p>
        </section>
      </div>
    </LegalLayout>
  );
}
