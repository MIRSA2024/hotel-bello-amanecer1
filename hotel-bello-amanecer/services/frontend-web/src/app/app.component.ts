import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';

interface Habitacion { id: number; numero: string; tipo: string; capacidad: number; precioNoche: number; }
interface Reserva { id: string; habitacionId: number; nombre: string; email: string;
  fechaEntrada: string; fechaSalida: string; huespedes: number; total: number; estado: string; }

/** En AWS el ALB enruta /api/* a la API. En local el frontend (8081) llama a la API en el puerto 8080. */
const API = '/api';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent {
  hoy = new Date().toISOString().slice(0, 10);
  busqueda = { entrada: this.hoy, salida: this.hoy, tipo: '', huespedes: 2 };
  habitaciones: Habitacion[] = [];
  buscado = false;

  seleccionada?: Habitacion;
  huesped = { nombre: '', email: '' };
  reserva?: Reserva;

  consultaId = '';
  consulta?: Reserva;

  mensaje = '';
  error = '';

  vista: 'cliente' | 'admin' = 'cliente';
  claveAdmin = '';
  adminActivo = false;
  reservasAdmin: Reserva[] = [];
  campana = false;
  avisos: Record<'cliente' | 'admin', string[]> = { cliente: [], admin: [] };
  nuevos = { cliente: 0, admin: 0 };
  private mias: { id: string; estado: string }[] = this.leer('hba-mias', []);
  private vistas: Record<string, string> = this.leer('hba-admin-vistas', {});

  constructor(private http: HttpClient) {
    this.avisos.cliente = this.leer('hba-avisos', []);
    setInterval(() => this.revisar(), 5000);
  }

  abrirCampana(): void {
    this.campana = !this.campana;
    this.nuevos[this.vista] = 0;
  }

  cambiarVista(): void {
    this.limpiar();
    this.campana = false;
    this.vista = this.vista === 'cliente' ? 'admin' : 'cliente';
  }

  ingresar(): void { this.limpiar(); this.cargarAdmin(); }

  salir(): void {
    this.adminActivo = false;
    this.claveAdmin = '';
    this.reservasAdmin = [];
    this.avisos.admin = [];
    this.nuevos.admin = 0;
  }

  private revisar(): void {
    for (const m of this.mias.filter(x => x.estado === 'PENDIENTE')) {
      this.http.get<Reserva>(`${API}/reservas/${m.id}`).subscribe({
        next: r => {
          if (r.estado === m.estado) { return; }
          m.estado = r.estado;
          this.avisar('cliente', `Su reserva ${r.id.slice(0, 8)} fue ${r.estado}.`);
          this.guardar('hba-mias', this.mias);
        },
        error: () => {}
      });
    }
    if (this.adminActivo) { this.cargarAdmin(); }
  }

  private cargarAdmin(): void {
    this.http.get<Reserva[]>(`${API}/admin/reservas`, { headers: { 'X-Admin-Key': this.claveAdmin } }).subscribe({
      next: lista => {
        const primera = !this.adminActivo;
        this.adminActivo = true;
        this.reservasAdmin = lista;
        for (const r of [...lista].reverse()) {
          const antes = this.vistas[r.id];
          if (!antes) { this.avisar('admin', `Nueva reserva de ${r.nombre} (${r.estado}).`); }
          else if (antes !== r.estado) { this.avisar('admin', `Reserva de ${r.nombre}: ${r.estado}.`); }
          this.vistas[r.id] = r.estado;
        }
        if (primera && this.campana) { this.nuevos.admin = 0; }
        this.guardar('hba-admin-vistas', this.vistas);
      },
      error: e => {
        this.salir();
        this.error = e.status === 401 ? 'Contraseña incorrecta' : 'No se pudo cargar el panel';
      }
    });
  }

  private avisar(quien: 'cliente' | 'admin', texto: string): void {
    this.avisos[quien] = [texto, ...this.avisos[quien]].slice(0, 20);
    this.nuevos[quien]++;
    if (quien === 'cliente') { this.guardar('hba-avisos', this.avisos.cliente); }
  }

  private leer<T>(clave: string, defecto: T): T {
    try { return JSON.parse(localStorage.getItem(clave) ?? '') as T; } catch { return defecto; }
  }

  private guardar(clave: string, valor: unknown): void {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch { /* sin almacenamiento */ }
  }

  buscar(): void {
    this.limpiar();
    const q = `entrada=${this.busqueda.entrada}&salida=${this.busqueda.salida}` +
      `&huespedes=${this.busqueda.huespedes}` + (this.busqueda.tipo ? `&tipo=${this.busqueda.tipo}` : '');
    this.http.get<Habitacion[]>(`${API}/habitaciones/disponibles?${q}`).subscribe({
      next: h => { this.habitaciones = h; this.buscado = true; this.seleccionada = undefined; },
      error: e => this.error = e.error?.error ?? 'No se pudo consultar la disponibilidad'
    });
  }

  elegir(h: Habitacion): void { this.seleccionada = h; this.reserva = undefined; }

  reservar(): void {
    if (!this.seleccionada) { return; }
    this.limpiar();
    this.consulta = undefined;
    this.http.post<Reserva>(`${API}/reservas`, {
      habitacionId: this.seleccionada.id,
      nombre: this.huesped.nombre,
      email: this.huesped.email,
      fechaEntrada: this.busqueda.entrada,
      fechaSalida: this.busqueda.salida,
      huespedes: this.busqueda.huespedes
    }).subscribe({
      next: r => { this.mias.push({ id: r.id, estado: r.estado }); this.guardar('hba-mias', this.mias);
        this.avisar('cliente', `Su reserva ${r.id.slice(0, 8)} está PENDIENTE.`); this.reserva = r; this.consultaId = r.id; this.mensaje = 'Reserva registrada. Estado inicial: PENDIENTE.'; },
      error: e => this.error = e.error?.error ?? 'No se pudo registrar la reserva'
    });
  }

  consultar(): void {
    this.limpiar();
    this.http.get<Reserva>(`${API}/reservas/${this.consultaId.trim()}`).subscribe({
      next: r => this.consulta = r,
      error: e => this.error = e.error?.error ?? 'Reserva no encontrada'
    });
  }

  private limpiar(): void { this.mensaje = ''; this.error = ''; }
}
