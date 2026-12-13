import { LoginForm } from "@/components/staff/login-form";

// No order data here, so this page can be static.
export default function StaffLoginPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-12">
      <div className="w-full max-w-sm rounded-[18px] bg-white p-6 shadow-sm">
        <p className="text-sm font-semibold text-brand-dark">Jarms Delight</p>
        <h1 className="mt-1 text-2xl font-bold">Staff login</h1>
        <LoginForm />
      </div>
    </main>
  );
}
