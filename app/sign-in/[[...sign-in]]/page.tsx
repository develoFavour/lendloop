import { SignIn } from "@clerk/nextjs";

export default function SignInPage() {
  return (
    <div className="mx-auto flex min-h-[calc(100vh-180px)] w-full max-w-[1200px] flex-col items-center justify-center px-4 py-14 sm:px-6">
      <div className="mb-8 max-w-md text-left">
        <p className="text-[10px] uppercase tracking-[0.05em] text-ash">
          Member access
        </p>
        <h1 className="mt-2 text-[28px] leading-[1.14] tracking-[-0.02em] font-normal text-ink">
          Sign in to LendLoop
        </h1>
        <p className="mt-2 text-[14px] text-ash">
          List tools from your shed, request dates, and manage incoming loans.
        </p>
      </div>
      <SignIn />
    </div>
  );
}
