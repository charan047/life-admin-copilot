import { SignUp } from "@clerk/nextjs";

export default function SignUpPage() {
  return (
    <div className="min-h-[calc(100vh-64px)] grid place-items-center px-4 py-10">
      <SignUp
        appearance={{
          variables: {
            colorPrimary: "#2563eb", // blue-600
            colorText: "#0f172a", // slate-900
            colorTextSecondary: "#475569", // slate-600
            colorBackground: "rgba(255,255,255,0.70)",
            borderRadius: "16px",
            fontFamily:
              'ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial',
          },
          elements: {
            card: "bg-white/70 backdrop-blur-xl border border-white/30 shadow-[0_20px_60px_-25px_rgba(2,6,23,0.35)]",
            headerTitle: "text-3xl font-extrabold tracking-tight text-slate-950",
            headerSubtitle: "text-sm text-slate-600",
            socialButtonsBlockButton:
              "rounded-2xl ring-1 ring-slate-200 shadow-sm hover:shadow-md transition",
            formButtonPrimary:
              "rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 shadow-sm hover:shadow-md transition active:scale-[0.99]",
            formFieldInput:
              "rounded-2xl border border-slate-200 bg-white/70 focus:ring-2 focus:ring-blue-500/30",
            footerActionLink: "text-blue-700 font-semibold hover:underline",
          },
        }}
      />
    </div>
  );
}
