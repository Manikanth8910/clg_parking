import { useEffect, useState, useCallback } from 'react';
import { ticketApi, Ticket, TicketMessage } from '@/lib/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { getSocket } from '@/lib/socket';

const statusColor: Record<string, string> = {
  OPEN: 'bg-red-100 text-red-800',
  ACKNOWLEDGED: 'bg-yellow-100 text-yellow-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  RESOLVED: 'bg-green-100 text-green-800',
  ESCALATED: 'bg-orange-100 text-orange-800',
  CLOSED: 'bg-gray-100 text-gray-800',
};

export default function FacultyTickets() {
  const { toast } = useToast();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [responseType, setResponseType] = useState('MOVING_NOW');
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(true);

  const loadTickets = useCallback(async () => {
    try {
      const data = await ticketApi.list({ limit: 100 });
      setTickets(data.tickets || []);
    } catch {
      toast({ title: 'Failed to load tickets', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [toast]);

  const loadMessages = async (ticketId: number) => {
    const data = await ticketApi.getMessages(ticketId);
    setMessages(data.messages || []);
    await ticketApi.markRead(ticketId);
  };

  useEffect(() => {
    loadTickets();
    const socket = getSocket();
    
    const handleTicketEvent = () => {
      loadTickets();
    };

    socket.on('new_ticket', handleTicketEvent);
    socket.on('ticket_updated', handleTicketEvent);

    return () => {
      socket.off('new_ticket', handleTicketEvent);
      socket.off('ticket_updated', handleTicketEvent);
    };
  }, [loadTickets]);

  const selectTicket = async (ticket: Ticket) => {
    setSelected(ticket);
    await loadMessages(ticket.id);
  };

  const handleAcknowledge = async () => {
    if (!selected) return;
    try {
      await ticketApi.acknowledge(selected.id, { response_type: responseType, comment });
      toast({ title: 'Ticket acknowledged' });
      await loadTickets();
      const updated = await ticketApi.get(selected.id);
      setSelected(updated.ticket);
    } catch {
      toast({ title: 'Failed to acknowledge', variant: 'destructive' });
    }
  };

  const handleSendMessage = async () => {
    if (!selected || !newMessage.trim()) return;
    try {
      await ticketApi.sendMessage(selected.id, newMessage.trim());
      setNewMessage('');
      await loadMessages(selected.id);
    } catch {
      toast({ title: 'Failed to send message', variant: 'destructive' });
    }
  };

  if (loading) {
    return <div className="container py-8">Loading tickets...</div>;
  }

  return (
    <div className="container py-8 space-y-6">
      <div>
        <h1 className="text-2xl font-bold">My Violation Tickets</h1>
        <p className="text-muted-foreground">View, acknowledge, and respond to parking compliance tickets.</p>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle>Active Tickets ({tickets.length})</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 max-h-[600px] overflow-y-auto">
            {tickets.length === 0 && <p className="text-sm text-muted-foreground">No tickets found.</p>}
            {tickets.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTicket(t)}
                className={`w-full text-left border rounded-lg p-4 hover:bg-muted/50 transition ${selected?.id === t.id ? 'ring-2 ring-primary' : ''}`}
              >
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <p className="font-semibold">{t.vehicle_number}</p>
                    <p className="text-sm text-muted-foreground">{t.issue_type || 'Violation'} · {t.location || 'Campus'}</p>
                  </div>
                  <Badge className={statusColor[t.status] || ''}>{t.status}</Badge>
                </div>
                {t.repeat_offender && <Badge variant="destructive" className="mt-2">Repeat Offender</Badge>}
                {t.sla?.state === 'warning' && <Badge variant="outline" className="mt-2 ml-1">SLA Warning</Badge>}
              </button>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{selected ? `Ticket #${selected.id}` : 'Select a ticket'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {!selected && <p className="text-sm text-muted-foreground">Select a ticket to view evidence and respond.</p>}
            {selected && (
              <>
                {selected.image_url && (
                  <div>
                    <p className="text-sm font-medium mb-2">Evidence</p>
                    <img src={selected.image_url} alt="Violation evidence" className="rounded-lg max-h-48 object-cover border" />
                  </div>
                )}
                <p className="text-sm">{selected.description || 'No description provided.'}</p>

                {['OPEN', 'ESCALATED'].includes(selected.status) && (
                  <div className="space-y-3 border-t pt-4">
                    <p className="font-medium">Acknowledge Ticket</p>
                    <Select value={responseType} onValueChange={setResponseType}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MOVING_NOW">Moving vehicle now</SelectItem>
                        <SelectItem value="NEED_MORE_TIME">Need more time</SelectItem>
                        <SelectItem value="NOT_MY_VEHICLE">Not my vehicle</SelectItem>
                      </SelectContent>
                    </Select>
                    <Textarea placeholder="Optional comment" value={comment} onChange={(e) => setComment(e.target.value)} />
                    <Button onClick={handleAcknowledge}>Acknowledge</Button>
                  </div>
                )}

                <div className="border-t pt-4 space-y-3">
                  <p className="font-medium">Conversation</p>
                  <div className="max-h-48 overflow-y-auto space-y-2">
                    {messages.map((m) => (
                      <div key={m.id} className="text-sm border rounded p-2">
                        <div className="flex justify-between text-xs text-muted-foreground">
                          <span>{m.sender_name || 'User'}</span>
                          <span>{new Date(m.created_at).toLocaleString()}</span>
                        </div>
                        <p>{m.message}</p>
                      </div>
                    ))}
                  </div>
                  <Textarea placeholder="Message security..." value={newMessage} onChange={(e) => setNewMessage(e.target.value)} />
                  <Button onClick={handleSendMessage} disabled={!newMessage.trim()}>Send Message</Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
