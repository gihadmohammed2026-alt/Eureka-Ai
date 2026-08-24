import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | Reeka AI',
  description: 'Privacy policy and account deletion information for Reeka AI.',
};

const sectionClass = 'space-y-3';

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-slate-950 px-5 py-12 text-slate-100">
      <article className="mx-auto max-w-3xl space-y-9 rounded-3xl border border-white/10 bg-slate-900/80 p-7 shadow-2xl sm:p-10">
        <header className="space-y-3 border-b border-white/10 pb-7">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-sky-400">Reeka AI</p>
          <h1 className="text-3xl font-bold sm:text-4xl">Privacy Policy</h1>
          <p className="text-sm text-slate-400">Last updated: August 24, 2026</p>
        </header>
        <section className={sectionClass}>
          <h2 className="text-xl font-semibold">Overview</h2>
          <p className="leading-7 text-slate-300">Eureka Digital operates Reeka AI. This policy explains what data the Reeka AI mobile application and web service process, why it is used, and the choices available to you.</p>
        </section>
        <section className={sectionClass}>
          <h2 className="text-xl font-semibold">Data we process</h2>
          <ul className="list-disc space-y-2 pl-6 leading-7 text-slate-300">
            <li>Email address and account identifier for authentication and account management.</li>
            <li>Chat messages, prompts, generated responses, and conversation history.</li>
            <li>Files you choose to upload when using document or image features.</li>
            <li>AI response reports you submit, including the selected reason and a limited response excerpt.</li>
            <li>Basic usage, security, and diagnostic records needed to operate and protect the service.</li>
          </ul>
        </section>
        <section className={sectionClass}>
          <h2 className="text-xl font-semibold">How data is used</h2>
          <p className="leading-7 text-slate-300">Data is used to authenticate users, provide requested AI features, maintain conversation history, generate or export content, investigate reports, prevent abuse, and improve service reliability. Reeka AI does not sell personal data and does not use the Android advertising ID.</p>
        </section>
        <section className={sectionClass}>
          <h2 className="text-xl font-semibold">AI providers and service partners</h2>
          <p className="leading-7 text-slate-300">Content may be sent securely to configured AI and infrastructure providers only as needed to answer a request or operate the service. Their processing is governed by their applicable terms and privacy protections. Provider credentials are kept on the Reeka AI backend and are not shipped inside the mobile application.</p>
        </section>
        <section className={sectionClass}>
          <h2 className="text-xl font-semibold">Security and retention</h2>
          <p className="leading-7 text-slate-300">Data is encrypted in transit using HTTPS. Account data and conversation history are retained while the account is active or as needed for security and legal obligations. Uploaded file bytes are processed for the requested feature and are not intentionally stored in chat history.</p>
        </section>
        <section className={sectionClass}>
          <h2 className="text-xl font-semibold">Delete your account and data</h2>
          <p className="leading-7 text-slate-300">In the Reeka AI app, open Settings, choose Delete account, review the warning, and confirm deletion. This permanently deletes the account, conversations, messages, linked file records, and associated usage records. Security or audit records that must be retained are anonymized so they no longer identify the deleted account.</p>
          <p className="leading-7 text-slate-300">If you cannot access the app, email <a className="font-medium text-sky-400 underline" href="mailto:gihad.mohammed@eureka-digital.co.uk">gihad.mohammed@eureka-digital.co.uk</a> with the subject "Reeka AI account deletion request" from the account email address.</p>
        </section>
        <section className={sectionClass}>
          <h2 className="text-xl font-semibold">Your choices</h2>
          <p className="leading-7 text-slate-300">You may choose whether to submit prompts, upload files, or report a response. You may request access, correction, or deletion of your account data by contacting us.</p>
        </section>
        <section className={sectionClass}>
          <h2 className="text-xl font-semibold">Contact</h2>
          <p className="leading-7 text-slate-300">Eureka Digital - <a className="font-medium text-sky-400 underline" href="mailto:gihad.mohammed@eureka-digital.co.uk">gihad.mohammed@eureka-digital.co.uk</a></p>
        </section>
      </article>
    </main>
  );
}
