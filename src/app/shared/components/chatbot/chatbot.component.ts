import { Component, signal, effect, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

export interface ChatMessage {
  id: string;
  sender: 'assistant' | 'user';
  text: string;
  timestamp: string;
}

export interface QuickQuestion {
  id: string;
  label: string;
  query: string;
}

@Component({
  selector: 'app-chatbot',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './chatbot.component.html',
  styleUrls: ['./chatbot.component.css'],
})
export class ChatbotComponent {
  @ViewChild('messagesContainer') private messagesContainer?: ElementRef<HTMLDivElement>;

  readonly isOpen = signal<boolean>(false);
  readonly isTyping = signal<boolean>(false);
  readonly inputText = signal<string>('');

  readonly quickQuestions: QuickQuestion[] = [
    { id: 'reservas', label: '¿Cómo reservar sala?', query: '¿Cómo realizar una reserva de laboratorio?' },
    { id: 'averias', label: 'Reportar avería / taller', query: '¿Cómo reportar una avería o equipo en taller?' },
    { id: 'ml', label: 'Analítica y Colas M/M/c', query: '¿Cómo funciona la predicción de demanda y colas M/M/c?' },
    { id: 'monitoreo', label: 'Monitoreo en vivo', query: '¿Cómo funciona el monitoreo en tiempo real por WebSockets?' },
    { id: 'horarios', label: 'Horarios de salas', query: '¿Cuáles son los horarios operativos del CITEF?' },
  ];

  readonly messages = signal<ChatMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Bienvenido a la plataforma del **Sistema CITEF (FCEE - UAGRM)**. Soy tu asistente virtual institucional. ¿En qué puedo orientarte hoy sobre el uso de salas, reservas, soporte o analítica?',
      timestamp: this.getCurrentTime(),
    },
  ]);

  constructor() {
    effect(() => {
      // Auto-scroll when messages change or typing toggles
      if (this.messages().length || this.isTyping()) {
        setTimeout(() => this.scrollToBottom(), 60);
      }
    });
  }

  toggleChat(): void {
    this.isOpen.update((v) => !v);
    if (this.isOpen()) {
      setTimeout(() => this.scrollToBottom(), 100);
    }
  }

  closeChat(): void {
    this.isOpen.set(false);
  }

  onInputTextChange(value: string): void {
    this.inputText.set(value);
  }

  sendQuickQuery(query: string): void {
    this.sendMessage(query);
  }

  sendCurrentMessage(): void {
    const text = this.inputText().trim();
    if (!text || this.isTyping()) return;
    this.sendMessage(text);
  }

  private sendMessage(text: string): void {
    const userMessage: ChatMessage = {
      id: `usr-${Date.now()}`,
      sender: 'user',
      text,
      timestamp: this.getCurrentTime(),
    };

    this.messages.update((list) => [...list, userMessage]);
    this.inputText.set('');
    this.isTyping.set(true);

    setTimeout(() => {
      const replyText = this.resolveAnswer(text);
      const assistantMessage: ChatMessage = {
        id: `ast-${Date.now()}`,
        sender: 'assistant',
        text: replyText,
        timestamp: this.getCurrentTime(),
      };
      this.messages.update((list) => [...list, assistantMessage]);
      this.isTyping.set(false);
    }, 450);
  }

  private resolveAnswer(query: string): string {
    const q = query.toLowerCase().trim();

    if (q.includes('reserva') || q.includes('solapamiento') || q.includes('clase') || q.includes('docente')) {
      return 'Para gestionar reservas:\n• Ingresa a **Reservas > Solicitudes** o **Calendario**.\n• Selecciona sala, fecha, horario operativo y materia.\n• El sistema valida en tiempo real que no existan colisiones ni solapamientos de horario con otras cátedras o exámenes.';
    }

    if (q.includes('averia') || q.includes('taller') || q.includes('soporte') || q.includes('rams') || q.includes('mantenimiento')) {
      return 'Para el soporte técnico de estaciones:\n• El auxiliar o docente reporta la avería en **Soporte > Gestión de Averías**.\n• Si requiere reparación, se traslada a **En Taller**, generando la orden formal y deshabilitando el equipo.\n• El técnico completa la reparación y firma el **Acta de Retorno**, calculando automáticamente los indicadores RAMS (MTBF, MTTR, Disponibilidad).';
    }

    if (q.includes('analitica') || q.includes('machine learning') || q.includes('ml') || q.includes('colas') || q.includes('erlang') || q.includes('prediccion') || q.includes('demanda')) {
      return 'El microservicio de Analítica Predictiva opera en el puerto 8001:\n• **RandomForest:** Proyecta la cantidad esperada de estudiantes por día y hora según datos históricos.\n• **Teoría de Colas M/M/c (Erlang-C):** Modela la probabilidad de demora, tiempo de espera en cola y factor de utilización para habilitar laboratorios preventivamente.';
    }

    if (q.includes('monitoreo') || q.includes('tiempo real') || q.includes('websocket') || q.includes('ocupacion') || q.includes('estacion') || q.includes('sala')) {
      return 'El módulo de **Monitoreo en Tiempo Real** sincroniza por WebSockets el estado de cada computadora en las salas LAB-01 y LAB-02:\n• **Verde:** Disponible.\n• **Azul:** Ocupada por estudiante.\n• **Morado:** Reservada.\n• **Naranja:** En mantenimiento / Taller.';
    }

    if (q.includes('horario') || q.includes('turno') || q.includes('atencion')) {
      return 'Los laboratorios CITEF operan en tres franjas oficiales:\n• **Mañana:** 07:00 a 12:00\n• **Tarde:** 12:00 a 18:00\n• **Noche:** 18:00 a 22:00\nCada franja cuenta con un auxiliar de guardia responsable asignado.';
    }

    if (q.includes('contraseña') || q.includes('login') || q.includes('clave') || q.includes('acceso') || q.includes('recuperar')) {
      return 'Para restablecer tu contraseña:\n• En la pantalla de login, haz clic en **¿Olvidaste tu contraseña?**.\n• Ingresa tu correo institucional y recibirás un enlace con token SHA-256 de 15 minutos para definir una nueva clave.';
    }

    if (q.includes('contacto') || q.includes('donde') || q.includes('ubicacion') || q.includes('modulo')) {
      return 'El Centro CITEF está ubicado en el **Módulo 254** de la Facultad de Ciencias Económicas y Empresariales (UAGRM). Correo de contacto institucional: **citef.fcee.uagrm@gmail.com**.';
    }

    if (/^(hola|buenos|buenas|saludos|que tal)/i.test(q)) {
      return 'Saludos cordiales. Estoy disponible para orientarte en cualquier proceso del CITEF: gestión de reservas, control de salas en vivo, órdenes de taller o consultas de analítica predictiva.';
    }

    return 'Gracias por tu consulta. Puedes seleccionar una de las preguntas sugeridas arriba o consultar temas de reservas, control de ocupación en vivo, órdenes de soporte técnico o analítica predictiva de demanda.';
  }

  private scrollToBottom(): void {
    if (this.messagesContainer?.nativeElement) {
      this.messagesContainer.nativeElement.scrollTop = this.messagesContainer.nativeElement.scrollHeight;
    }
  }

  private getCurrentTime(): string {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
}
