import Image from "next/image";
import { LoginForm } from "@/components/staff/login-form";

// No order data here, so this page can be static.
export default function StaffLoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-[16px] bg-white p-6 shadow-[0_1px_3px_rgba(43,32,36,0.1)]">
        <div className="flex flex-col items-center text-center">
          <span className="flex size-16 items-center justify-center rounded-full border border-line bg-white">
            <Image src="/brand/logo-mark.webp" alt="" width={96} height={88} className="h-11 w-auto" priority />
          </span>
          <p className="mt-3 text-sm font-semibold text-brand-dark">Jarms Delight</p>
          <h1 className="mt-0.5 text-2xl font-bold">Staff login</h1>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
