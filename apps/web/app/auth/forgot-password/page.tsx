import Link from 'next/link';

export default function ForgotPassword() {
  return (
    <div className="min-h-screen bg-[#0B1F3A] flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-7 space-y-3 text-center">
        <h1 className="text-lg font-semibold text-gray-900">Password reset</h1>
        <p className="text-sm text-gray-600">Administrator passwords cannot be reset from the website. Signed-in administrators can change their own password from the header. If a password is lost, the owner re-provisions the account with the provisioning script.</p>
        <Link href="/auth/login" className="text-sm text-[#176B4A] hover:underline">Back to sign in</Link>
      </div>
    </div>
  );
}
