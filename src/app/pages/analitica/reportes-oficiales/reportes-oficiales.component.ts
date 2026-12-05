import { Component, OnInit, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {
  AnaliticaService,
  ReporteCatalogoItem,
  FiltroReporteDto,
  EsquemaTablaDinamica,
  FiltroReporteDinamicoDto,
  ReporteOficialResponse,
} from '../../../core/services/analitica.service';
import {
  InfraestructuraService,
  SalaItem,
} from '../../../core/services/infraestructura.service';
import {
  ModalAlertComponent,
  PaginationComponent,
} from '../../../shared/components';

@Component({
  selector: 'app-reportes-oficiales',
  standalone: true,
  imports: [CommonModule, FormsModule, ModalAlertComponent, PaginationComponent],
  templateUrl: './reportes-oficiales.component.html',
  styleUrls: ['./reportes-oficiales.component.css'],
})
export class ReportesOficialesComponent implements OnInit {
  private readonly analiticaService = inject(AnaliticaService);
  private readonly infraService = inject(InfraestructuraService);

  // Modo activo: OFICIAL (5 institucionales) | DINAMICO (Constructor a medida)
  modoActivo = signal<'OFICIAL' | 'DINAMICO'>('OFICIAL');

  // Estados generales
  cargandoCatalogo = signal<boolean>(false);
  exportandoExcel = signal<boolean>(false);
  cargandoPdf = signal<boolean>(false);
  cargandoVistaPrevia = signal<boolean>(false);
  mensajeError = signal<string | null>(null);

  // Datos base
  catalogoReportes = signal<ReporteCatalogoItem[]>([]);
  reporteSeleccionado = signal<ReporteCatalogoItem | null>(null);
  salas = signal<SalaItem[]>([]);

  // Filtros de Reportes Oficiales
  filtroFechaInicio = signal<string>('');
  filtroFechaFin = signal<string>('');
  filtroSalaId = signal<number | null>(null);

  // Vista previa en tabla para Reportes Oficiales
  vistaPreviaOficial = signal<ReporteOficialResponse | null>(null);
  paginaOficial = signal<number>(1);
  readonly limitePagina = 15;

  filasOficialPaginadas = computed(() => {
    const res = this.vistaPreviaOficial();
    if (!res?.filas) return [];
    const inicio = (this.paginaOficial() - 1) * this.limitePagina;
    return res.filas.slice(inicio, inicio + this.limitePagina);
  });

  // Constructor Dinámico
  esquemasDinamicos = signal<EsquemaTablaDinamica[]>([]);
  cargandoEsquema = signal<boolean>(false);
  tablaSeleccionada = signal<string>('reservas');
  atributosSeleccionados = signal<string[]>([]);
  tituloPersonalizado = signal<string>('');
  dinFechaInicio = signal<string>('');
  dinFechaFin = signal<string>('');
  dinSalaId = signal<number | null>(null);
  dinEstado = signal<string>('');
  dinTipo = signal<string>('');
  dinBusqueda = signal<string>('');
  dinOrdenCampo = signal<string>('');
  dinOrdenDir = signal<'ASC' | 'DESC'>('DESC');
  dinLimite = signal<number>(200);

  consultandoDinamico = signal<boolean>(false);
  resultadoDinamico = signal<ReporteOficialResponse | null>(null);
  paginaDinamica = signal<number>(1);

  esquemaActual = computed<EsquemaTablaDinamica | null>(() => {
    const clave = this.tablaSeleccionada();
    return this.esquemasDinamicos().find((t) => t.clave === clave) || null;
  });

  filasDinamicasPaginadas = computed(() => {
    const res = this.resultadoDinamico();
    if (!res?.filas) return [];
    const inicio = (this.paginaDinamica() - 1) * this.limitePagina;
    return res.filas.slice(inicio, inicio + this.limitePagina);
  });

  // Modal Vista Previa PDF Oficial (compartido entre ambos modos)
  mostrarModalPdf = signal<boolean>(false);
  datosPdfPreview = signal<ReporteOficialResponse | null>(null);

  ngOnInit(): void {
    const hoy = new Date();
    const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
    const fechaDesde = inicioMes.toISOString().slice(0, 10);
    const fechaHasta = hoy.toISOString().slice(0, 10);

    this.filtroFechaInicio.set(fechaDesde);
    this.filtroFechaFin.set(fechaHasta);
    this.dinFechaInicio.set(fechaDesde);
    this.dinFechaFin.set(fechaHasta);

    this.cargarCatalogo();
    this.cargarSalas();
    this.cargarEsquemaDinamico();
  }

  cambiarModo(modo: 'OFICIAL' | 'DINAMICO'): void {
    this.modoActivo.set(modo);
    this.mensajeError.set(null);
  }

  cargarCatalogo(): void {
    this.cargandoCatalogo.set(true);
    this.analiticaService.getCatalogoReportes().subscribe({
      next: (res) => {
        this.catalogoReportes.set(res || []);
        if (res && res.length > 0 && !this.reporteSeleccionado()) {
          this.reporteSeleccionado.set(res[0]);
        }
        this.cargandoCatalogo.set(false);
      },
      error: (err) => {
        this.mensajeError.set(
          err?.error?.message || 'No se pudo cargar el catálogo de reportes.',
        );
        this.cargandoCatalogo.set(false);
      },
    });
  }

  cargarSalas(): void {
    this.infraService.getSalas({ activo: true }).subscribe({
      next: (res) => this.salas.set(res || []),
      error: () => {},
    });
  }

  cargarEsquemaDinamico(): void {
    this.cargandoEsquema.set(true);
    this.analiticaService.getEsquemaDinamico().subscribe({
      next: (esquema) => {
        this.esquemasDinamicos.set(esquema || []);
        if (esquema && esquema.length > 0) {
          this.seleccionarTablaDinamica(esquema[0].clave, false);
        }
        this.cargandoEsquema.set(false);
      },
      error: (err) => {
        this.mensajeError.set(
          err?.error?.message ||
            'No se pudo cargar el esquema para reportes dinámicos.',
        );
        this.cargandoEsquema.set(false);
      },
    });
  }

  // ==================== MODO REPORTES OFICIALES ====================

  seleccionarReporte(rep: ReporteCatalogoItem): void {
    this.reporteSeleccionado.set(rep);
    this.vistaPreviaOficial.set(null);
    this.paginaOficial.set(1);
    this.mensajeError.set(null);
  }

  private construirDtoOficial(formato: 'EXCEL' | 'PDF'): FiltroReporteDto | null {
    const sel = this.reporteSeleccionado();
    if (!sel) return null;
    return {
      codigo_reporte: sel.codigo,
      fecha_inicio: this.filtroFechaInicio() || undefined,
      fecha_fin: this.filtroFechaFin() || undefined,
      id_sala: this.filtroSalaId(),
      formato,
    };
  }

  consultarVistaPreviaOficial(): void {
    const dto = this.construirDtoOficial('PDF');
    if (!dto) return;

    this.cargandoVistaPrevia.set(true);
    this.mensajeError.set(null);
    this.paginaOficial.set(1);

    this.analiticaService.getReportePdfData(dto).subscribe({
      next: (data) => {
        this.vistaPreviaOficial.set(data);
        this.cargandoVistaPrevia.set(false);
      },
      error: (err) => {
        this.mensajeError.set(
          this.extraerMensajeError(
            err,
            'No se pudo consultar el reporte en el servidor.',
          ),
        );
        this.cargandoVistaPrevia.set(false);
      },
    });
  }

  exportarExcel(): void {
    const sel = this.reporteSeleccionado();
    const dto = this.construirDtoOficial('EXCEL');
    if (!sel || !dto) return;

    this.exportandoExcel.set(true);
    this.mensajeError.set(null);

    this.analiticaService.exportarExcel(dto).subscribe({
      next: (blob: Blob) => {
        const fechaStr = new Date().toISOString().slice(0, 10);
        this.descargarBlob(blob, `CITEF_${sel.codigo}_${fechaStr}.xlsx`);
        this.exportandoExcel.set(false);
      },
      error: (err) => {
        this.mensajeError.set(
          this.extraerMensajeError(
            err,
            'No se pudo generar el libro Excel (.xlsx).',
          ),
        );
        this.exportandoExcel.set(false);
      },
    });
  }

  abrirVistaPreviaPdf(): void {
    const dto = this.construirDtoOficial('PDF');
    if (!dto) return;

    this.cargandoPdf.set(true);
    this.mensajeError.set(null);

    this.analiticaService.getReportePdfData(dto).subscribe({
      next: (data) => {
        this.vistaPreviaOficial.set(data);
        this.datosPdfPreview.set(data);
        this.cargandoPdf.set(false);
        this.mostrarModalPdf.set(true);
      },
      error: (err) => {
        this.mensajeError.set(
          this.extraerMensajeError(
            err,
            'Error al generar el documento PDF oficial.',
          ),
        );
        this.cargandoPdf.set(false);
      },
    });
  }

  // ==================== MODO CONSTRUCTOR DINÁMICO ====================

  seleccionarTablaDinamica(claveTabla: string, autoConsultar = false): void {
    this.tablaSeleccionada.set(claveTabla);
    this.resultadoDinamico.set(null);
    this.paginaDinamica.set(1);
    this.dinEstado.set('');
    this.dinTipo.set('');
    this.dinBusqueda.set('');
    this.mensajeError.set(null);

    const esquema = this.esquemasDinamicos().find((t) => t.clave === claveTabla);
    if (esquema) {
      const defaults = esquema.atributos
        .filter((a) => a.por_defecto)
        .map((a) => a.clave);
      this.atributosSeleccionados.set(
        defaults.length > 0 ? defaults : esquema.atributos.map((a) => a.clave),
      );
      this.dinOrdenCampo.set(esquema.orden_por_defecto || '');
      if (autoConsultar) {
        this.consultarDinamico();
      }
    }
  }

  estaAtributoSeleccionado(clave: string): boolean {
    return this.atributosSeleccionados().includes(clave);
  }

  toggleAtributo(clave: string): void {
    const actuales = this.atributosSeleccionados();
    if (actuales.includes(clave)) {
      if (actuales.length <= 1) {
        this.mensajeError.set('Debe mantener al menos un atributo seleccionado.');
        return;
      }
      this.atributosSeleccionados.set(actuales.filter((a) => a !== clave));
    } else {
      const esquema = this.esquemaActual();
      if (esquema) {
        const conjunto = new Set([...actuales, clave]);
        this.atributosSeleccionados.set(
          esquema.atributos
            .filter((a) => conjunto.has(a.clave))
            .map((a) => a.clave),
        );
      } else {
        this.atributosSeleccionados.set([...actuales, clave]);
      }
    }
    this.mensajeError.set(null);
  }

  seleccionarTodosAtributos(): void {
    const esquema = this.esquemaActual();
    if (!esquema) return;
    this.atributosSeleccionados.set(esquema.atributos.map((a) => a.clave));
    this.mensajeError.set(null);
  }

  restablecerAtributosDefecto(): void {
    const esquema = this.esquemaActual();
    if (!esquema) return;
    const defaults = esquema.atributos
      .filter((a) => a.por_defecto)
      .map((a) => a.clave);
    this.atributosSeleccionados.set(
      defaults.length > 0 ? defaults : [esquema.atributos[0].clave],
    );
    this.mensajeError.set(null);
  }

  limpiarFiltrosDinamicos(): void {
    this.tituloPersonalizado.set('');
    this.dinFechaInicio.set('');
    this.dinFechaFin.set('');
    this.dinSalaId.set(null);
    this.dinEstado.set('');
    this.dinTipo.set('');
    this.dinBusqueda.set('');
    this.dinOrdenDir.set('DESC');
    this.dinLimite.set(200);
    const esquema = this.esquemaActual();
    if (esquema) {
      this.dinOrdenCampo.set(esquema.orden_por_defecto || '');
    }
    this.consultarDinamico();
  }

  private construirDtoDinamico(): FiltroReporteDinamicoDto | null {
    const attrs = this.atributosSeleccionados();
    if (!attrs || attrs.length === 0) {
      this.mensajeError.set('Seleccione al menos un atributo para generar el informe.');
      return null;
    }

    return {
      tabla: this.tablaSeleccionada(),
      atributos: attrs,
      titulo_personalizado: this.tituloPersonalizado().trim() || undefined,
      fecha_inicio: this.dinFechaInicio() || undefined,
      fecha_fin: this.dinFechaFin() || undefined,
      id_sala: this.dinSalaId(),
      estado: this.dinEstado() || undefined,
      tipo: this.dinTipo() || undefined,
      busqueda: this.dinBusqueda().trim() || undefined,
      orden_campo: this.dinOrdenCampo() || undefined,
      orden_dir: this.dinOrdenDir(),
      limite: this.dinLimite(),
    };
  }

  consultarDinamico(): void {
    const dto = this.construirDtoDinamico();
    if (!dto) return;

    this.consultandoDinamico.set(true);
    this.mensajeError.set(null);
    this.paginaDinamica.set(1);

    this.analiticaService.consultarReporteDinamico(dto).subscribe({
      next: (res) => {
        this.resultadoDinamico.set(res);
        this.consultandoDinamico.set(false);
      },
      error: (err) => {
        this.mensajeError.set(
          this.extraerMensajeError(
            err,
            'No se pudo ejecutar la consulta dinámica.',
          ),
        );
        this.consultandoDinamico.set(false);
      },
    });
  }

  exportarExcelDinamico(): void {
    const dto = this.construirDtoDinamico();
    if (!dto) return;

    this.exportandoExcel.set(true);
    this.mensajeError.set(null);

    this.analiticaService.exportarExcelDinamico(dto).subscribe({
      next: (blob: Blob) => {
        const fechaStr = new Date().toISOString().slice(0, 10);
        this.descargarBlob(
          blob,
          `CITEF_DIN_${dto.tabla.toUpperCase()}_${fechaStr}.xlsx`,
        );
        this.exportandoExcel.set(false);
      },
      error: (err) => {
        this.mensajeError.set(
          this.extraerMensajeError(
            err,
            'No se pudo exportar el reporte dinámico a Excel.',
          ),
        );
        this.exportandoExcel.set(false);
      },
    });
  }

  abrirPdfDinamico(): void {
    const dto = this.construirDtoDinamico();
    if (!dto) return;

    this.cargandoPdf.set(true);
    this.mensajeError.set(null);

    this.analiticaService.getPdfDinamico(dto).subscribe({
      next: (data) => {
        this.resultadoDinamico.set(data);
        this.datosPdfPreview.set(data);
        this.cargandoPdf.set(false);
        this.mostrarModalPdf.set(true);
      },
      error: (err) => {
        this.mensajeError.set(
          this.extraerMensajeError(
            err,
            'Error al generar el PDF del reporte dinámico.',
          ),
        );
        this.cargandoPdf.set(false);
      },
    });
  }

  // ==================== UTILIDADES COMPARTIDAS ====================

  getMetricasEntries(metricas?: Record<string, any> | null): Array<{ key: string; value: any }> {
    if (!metricas) return [];
    return Object.entries(metricas).map(([key, value]) => ({ key, value }));
  }

  getFiltrosActivosTexto(filtros?: Record<string, any> | null): string {
    if (!filtros) return 'Sin filtros adicionales';
    return Object.entries(filtros)
      .filter(([, v]) => v !== null && v !== undefined && v !== '')
      .map(([k, v]) => `${k}: ${v}`)
      .join(' | ');
  }

  cerrarModalPdf(): void {
    this.mostrarModalPdf.set(false);
    this.datosPdfPreview.set(null);
  }

  imprimirDocumentoOficial(): void {
    window.print();
  }

  private extraerMensajeError(err: any, fallback: string): string {
    const msg = err?.error?.message;
    if (Array.isArray(msg)) return msg.join(', ');
    if (typeof msg === 'string' && msg.trim()) return msg;
    return fallback;
  }

  private descargarBlob(blob: Blob, nombreArchivo: string): void {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = nombreArchivo;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
  }
}
