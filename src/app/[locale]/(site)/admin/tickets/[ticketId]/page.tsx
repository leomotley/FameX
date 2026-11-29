import { TicketThread } from "@/components/ticket-thread";

export default async function AdminTicketPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = await params;
  return <TicketThread ticketId={ticketId} manage />;
}
