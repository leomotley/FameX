export function AuthStage({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid lg:grid-cols-2">
      <div className="flex items-center px-6 py-16 sm:px-12 lg:min-h-[40rem] lg:px-16">
        <div className="mx-auto w-full max-w-[26rem]">{children}</div>
      </div>
      <div className="hidden bg-accent lg:block">
        <div className="flex h-full min-h-[40rem] items-end justify-center gap-4 px-[12%]">
          <span className="h-44 flex-1 rounded-t-[22px] bg-[#c6dc4e]" />
          <span className="h-64 flex-1 rounded-t-[22px] bg-[#8eae34]" />
          <span className="h-80 flex-1 rounded-t-[22px] bg-[#6d8c28]" />
          <span className="h-[28rem] flex-1 rounded-t-[22px] bg-[#0a0a0a]" />
        </div>
      </div>
    </div>
  );
}
