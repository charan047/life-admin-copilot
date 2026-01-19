// app/sign-in/page.tsx
import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <main className="min-h-[calc(100vh-64px)] px-4 py-10 grid place-items-center">
      <SignIn
        appearance={{
          variables: {
            colorPrimary: "#2563eb", // blue-600
            colorText: "#0f172a", // slate-900
            colorTextSecondary: "#475569", // slate-600
            colorBackground: "rgba(255,255,255,0.70)",
            borderRadius: "20px",
            fontFamily:
              'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
          },
          elements: {
            // main container card
            card: `
              bg-white/70 backdrop-blur-xl
              border border-white/30
              shadow-[0_20px_60px_-25px_rgba(2,6,23,0.35)]
            `,

            // titles
            headerTitle: "text-3xl font-extrabold tracking-tight text-slate-950",
            headerSubtitle: "text-sm text-slate-600",

            // inputs + labels
            formFieldLabel: "text-sm font-semibold text-slate-800",
            formFieldInput: `
              rounded-2xl border border-slate-200 bg-white/70
              px-4 py-3 text-sm text-slate-950
              focus:ring-2 focus:ring-blue-500/30
            `,

            // primary button (match your gradient)
            formButtonPrimary: `
              rounded-2xl px-5 py-3 text-sm font-semibold text-white
              bg-gradient-to-r from-blue-600 to-indigo-600
              shadow-sm hover:shadow-md
              hover:from-blue-700 hover:to-indigo-700
              transition active:scale-[0.99]
              focus:outline-none focus:ring-2 focus:ring-blue-500/40
            `,

            // secondary links
            footerActionLink: "text-blue-700 font-semibold hover:underline",
            formFieldAction: "text-blue-700 font-semibold hover:underline",

            // social buttons (if enabled)
            socialButtonsBlockButton: `
              rounded-2xl bg-white/70
              ring-1 ring-slate-200
              shadow-sm hover:shadow-md transition
            `,
            socialButtonsBlockButtonText: "font-semibold text-slate-900",

            // divider (Or / line)
            dividerLine: "bg-slate-200",
            dividerText: "text-slate-500 text-xs font-semibold",
          },
        }}
      />
    </main>
  );
}
