import { TicketThread } from "@/components/ticket-thread";

export default async function TicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  return <TicketThread ticketId={ticketId} />;
}
