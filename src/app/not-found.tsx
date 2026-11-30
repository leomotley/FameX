import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col justify-center px-4">
      <h1 className="h1">That page isn&apos;t here.</h1>
      <Link href="/" className="fx-btn fx-btn-primary mt-6 w-fit">
        Back to FameX
      </Link>
    </main>
  );
}
