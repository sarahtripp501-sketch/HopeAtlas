// TODO: Cache Components adoption. Refactor this route so this opt-out can be removed.
// See: https://nextjs.org/docs/app/guides/migrating-to-cache-components

import { theme, skyGradient, fonts } from "../../lib/theme";
export default function PrivacyPolicyPage() {
  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Privacy Policy</h1>
      <p style={styles.updated}>Last updated: December 28, 2026</p>

      <p style={styles.text}>
        Hope Atlas ("we," "our," or "the app") helps people navigate a cancer diagnosis by
        organizing diagnosis information, treatments, appointments, documents, and support
        resources in one place. This policy explains what information the app collects, how
        it's used, and what choices you have.
      </p>

      <div style={styles.section}>
        <h2 style={styles.subheading}>1. Information we collect</h2>
        <p style={styles.text}>
          Hope Atlas does not require an account or login. Instead, each person is identified
          by a private, anonymous session generated and stored on their own device (inside the
          iPhone app, or in your browser on the website). Depending on how you use the app,
          this session may be associated with:
        </p>
        <ul style={styles.list}>
          <li style={styles.listItem}>Profile details you enter (name, email, phone number, diagnosis, stage, grade, biomarkers, genetic variants, age, insurance, income, ZIP code, current and past treatment)</li>
          <li style={styles.listItem}>Whether you told us you are a patient, a caregiver, or just exploring</li>
          <li style={styles.listItem}>Appointments, medications, and diagnosis history you add</li>
          <li style={styles.listItem}>Documents you upload (such as pathology reports, scans, or lab results). AI-generated plain-language explanations are only created if you choose to opt in at the time of upload — they are not generated automatically</li>
          <li style={styles.listItem}>Care Circle members you invite and the permissions you assign them</li>
          <li style={styles.listItem}>Updates and messages posted within Care Circle</li>
          <li style={styles.listItem}>Notification preferences (whether you've opted into email and/or text notifications)</li>
          <li style={styles.listItem}>Cached results from clinical trial and financial assistance matching, stored temporarily to avoid repeating the same search unnecessarily</li>
          <li style={styles.listItem}>Your questions and AI Navigator's answers, saved so your conversation history is available the next time you visit. You can clear this at any time from the AI Navigator page</li>
          <li style={styles.listItem}>Feedback, ratings, and issue reports you submit</li>
        </ul>
        <p style={styles.text}>
          If you join the launch list on our website (hopeatlas.co), we collect your email
          address, the date you signed up, and the wording of the consent you agreed to. We use
          it only to send you one email when the app launches. It is not linked to any health
          information, and you can ask us to remove it at any time by emailing{" "}
          <a href="mailto:hello@hopeatlas.co" style={styles.link}>hello@hopeatlas.co</a>. The
          website itself does not use advertising or analytics trackers.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>2. How your information is used</h2>
        <p style={styles.text}>
          Information you provide is used to personalize what you see in the app — for example,
          matching you with relevant clinical trials, financial assistance programs, and support
          organizations, and generating plain-language explanations of uploaded medical documents.
        </p>
        <p style={styles.text}>
          Some features send relevant information to Anthropic's Claude API to generate
          personalized content (such as document explanations, trial matching, and AI-assisted
          answers to your questions). This can include your diagnosis, stage, age and location,
          and the questions you type. This information is processed to generate a response and
          is not used by us to train AI models.
        </p>
        <p style={styles.text}>
          To find real clinical trials, we send your diagnosis (and, if provided, your
          location) to ClinicalTrials.gov, the U.S. government's public clinical trials
          registry, to retrieve currently-recruiting trials. This ensures every trial shown to
          you is real and verifiable, rather than AI-generated. Anthropic's Claude API is then
          used only to help explain and rank the real results already retrieved — not to search
          for or invent trials.
        </p>
        <p style={styles.text}>
          If you opt into email notifications, we use Resend, a third-party email delivery
          service, to send Care Circle updates, appointment reminders, and alerts about new
          trial, grant, or resource matches to the email address you provide.
        </p>
        <p style={styles.text}>
          If you opt into text notifications and provide a phone number, we use Twilio, a
          third-party messaging service, to send the same types of alerts via SMS. Message
          frequency varies based on your matches, up to about 1 message per day. Standard
          message and data rates from your mobile carrier may apply. You can opt out at any
          time by replying STOP to any message, or by disabling text notifications from Alerts
          & Notifications in the app. We do not sell or share your phone number with third
          parties for their own marketing purposes; it is used only to deliver the
          notifications described here. Text messaging originator opt-in data and consent are
          not shared with any third parties or affiliates for marketing or promotional purposes.
        </p>
        <p style={styles.text}>
          In the iPhone app, medication and appointment reminders are scheduled as notifications
          on your phone itself. They are created on your device, not sent from our servers, and
          their text never includes medication names or appointment details. You can turn them
          off anytime in your iPhone's Settings.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>3. Who can see your information</h2>
        <p style={styles.text}>
          By default, your information is visible only to you. If you choose to invite someone
          to your Care Circle, you control exactly what that person can see through individual
          permission settings — nothing is shared automatically. You can revoke or expire a
          person's access at any time, and the app records when their access was last used.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>4. Data storage and security</h2>
        <p style={styles.text}>
          Data is stored using Supabase, a third-party database and file storage provider. We
          take reasonable measures to protect this information, including database-level access
          controls that restrict each session to its own data, but no method of electronic
          storage is completely secure, and we cannot guarantee absolute security.
        </p>
        <p style={styles.text}>
          Because there is no login system, your data is tied to a session stored on your
          device. In the iPhone app this is kept inside the app, and on the website it is kept
          in your browser. The app and the website each keep their own session, and so does
          each browser, so information you add in one won't appear in another. If you delete
          the app, clear your browser data or switch devices, you may lose access to previously
          entered information unless you've exported it.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>5. Your choices</h2>
        <p style={styles.text}>
                   You can export a full copy of everything tied to your session at any time from
          More → Data & Privacy → Export my data. You can also permanently delete everything
          tied to your session from the same page — this action cannot be undone. Deleting the
          app from your phone does not delete the information stored on our servers, so use
          the delete option on that page first if you want it removed.
        </p>
        <p style={styles.text}>
          You can turn email and text notifications on or off at any time from Alerts &
          Notifications in the app.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>6. Third-party organizations and links</h2>
        <p style={styles.text}>
          Hope Atlas provides information about and links to third-party organizations, clinical
          trials, and financial assistance programs. We do not control these organizations and
          are not responsible for their content, privacy practices, or the accuracy of their
          information. Always verify details directly with each organization.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>7. Not medical advice</h2>
        <p style={styles.text}>
          Hope Atlas provides general educational information and organizational tools. It does
          not provide medical advice, diagnosis, or treatment, and is not a substitute for
          professional medical care. Always consult your oncology team about decisions related
          to your care.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>8. Children's privacy</h2>
        <p style={styles.text}>
          Hope Atlas is not directed at children under 13, and we do not knowingly collect
          information from children under 13.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>9. Canadian users</h2>
        <p style={styles.text}>
          If you use Hope Atlas in Canada, we handle your personal information in line with
          Canada's federal privacy law (PIPEDA) and, for people who live in Quebec, Quebec's
          privacy law. By using the app and entering your information, you consent to the
          collection, use and disclosure described in this policy. You can withdraw that
          consent at any time, as described below.
        </p>
        <p style={styles.text}>
          <strong>Where your information is processed.</strong> Your information is stored and
          processed outside Canada, including in the United States, by the service providers
          described in this policy: Supabase for storage, Anthropic for AI features, Resend for
          email, Twilio for text messages, and Vercel for hosting. We use these providers only
          to run the app. Information held outside Canada can be accessed by courts and
          authorities in those countries under their laws. If you live in Quebec, this means
          your information may be transferred outside Quebec.
        </p>
        <p style={styles.text}>
          <strong>How long we keep it.</strong> We keep the information tied to your session
          until you delete it, or ask us to delete it.
        </p>
        <p style={styles.text}>
          <strong>Your rights.</strong> You can ask to see the personal information we hold
          about you, ask us to correct it, and withdraw your consent at any time. Most of this
          you can do yourself: More → Data & Privacy lets you export or permanently delete
          everything tied to your session. If you withdraw consent or delete your information,
          some features may stop working. For anything else, email{" "}
          <a href="mailto:hello@hopeatlas.co" style={styles.link}>hello@hopeatlas.co</a>.
        </p>
        <p style={styles.text}>
          <strong>Privacy officer.</strong> Sarah Tripp, Founder, is responsible for privacy at
          Hope Atlas and can be reached at{" "}
          <a href="mailto:hello@hopeatlas.co" style={styles.link}>hello@hopeatlas.co</a>.
        </p>
        <p style={styles.text}>
          <strong>If something goes wrong.</strong> If a breach of our security safeguards
          creates a real risk of significant harm to you, we will tell you and the privacy
          regulator, as the law requires.
        </p>
        <p style={styles.text}>
          <strong>Complaints.</strong> If you are not satisfied with our response, you can
          contact the{" "}
          <a href="https://www.priv.gc.ca" target="_blank" rel="noopener noreferrer" style={styles.link}>
            Office of the Privacy Commissioner of Canada
          </a>
          {" "}or, if you live in Quebec, the{" "}
          <a href="https://www.cai.gouv.qc.ca" target="_blank" rel="noopener noreferrer" style={styles.link}>
            Commission d'accès à l'information du Québec
          </a>.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>10. Changes to this policy</h2>
        <p style={styles.text}>
          We may update this privacy policy from time to time. Material changes will be
          reflected by updating the "Last updated" date at the top of this page.
        </p>
      </div>

      <div style={styles.section}>
        <h2 style={styles.subheading}>11. Contact us</h2>
        <p style={styles.text}>
          If you have questions about this privacy policy or your data, contact us at{" "}
          <a href="mailto:hello@hopeatlas.co" style={styles.link}>hello@hopeatlas.co</a>.
        </p>
      </div>
    </div>
  );
}
const styles = {
  page: {
    minHeight: "100vh",
    background: skyGradient,
    backgroundAttachment: "fixed",
    padding: "24px 16px 120px", // clears the fixed tab bar
    maxWidth: "700px",
    margin: "0 auto",
    fontFamily: fonts.body,
    color: theme.navy,
    boxSizing: "border-box",
  },
  heading: {
    fontFamily: fonts.heading,
    fontSize: "30px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 4px",
  },
  updated: { fontSize: "13.5px", color: theme.muted, marginBottom: "24px" },
  section: { marginBottom: "26px" },
  subheading: {
    fontFamily: fonts.heading,
    fontSize: "20px",
    fontWeight: 600,
    color: theme.navy,
    margin: "0 0 8px",
  },
  text: { fontSize: "15px", lineHeight: 1.7, color: theme.navy, marginBottom: "10px" },
  list: { margin: "0 0 10px", paddingLeft: "22px" },
  listItem: { fontSize: "15px", lineHeight: 1.7, color: theme.navy, marginBottom: "4px" },
  link: { color: theme.slate, fontWeight: 600, textDecoration: "underline" },
};