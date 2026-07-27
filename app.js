// app.js - Lógica completa de la aplicación
function pedidoApp() {
    return {
        // Estado
        paso: 1,
        proveedores: [],
        productos: [],
        proveedorSeleccionado: null,
        proveedorId: null,
        pedidoId: null,
        cantidades: {},
        cargando: false,
        error: null,
        
        // Inicialización
        async init() {
            console.log('📱 App iniciada');
            await this.cargarProveedores();
        },
        
        // Cargar proveedores desde el backend
        async cargarProveedores() {
            this.cargando = true;
            this.error = null;
            
            try {
                const response = await fetch(`${CONFIG.API_URL}/api/proveedores`);
                if (!response.ok) throw new Error('Error al cargar proveedores');
                
                this.proveedores = await response.json();
                
                if (this.proveedores.length === 0) {
                    this.error = 'No hay proveedores cargados. Agregá uno en la base de datos.';
                }
            } catch (error) {
                console.error('Error:', error);
                this.error = '❌ No se pudo conectar al servidor. Verificá tu conexión.';
            } finally {
                this.cargando = false;
            }
        },
        
        // Seleccionar proveedor y crear pedido
        async seleccionarProveedor(id) {
            this.cargando = true;
            this.error = null;
            
            try {
                const proveedor = this.proveedores.find(p => p.id === id);
                this.proveedorSeleccionado = proveedor.nombre;
                this.proveedorId = id;
                
                // Crear pedido en backend
                const response = await fetch(`${CONFIG.API_URL}/pedido/iniciar/${id}`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    }
                });
                
                if (!response.ok) throw new Error('Error al crear pedido');
                
                const data = await response.json();
                this.pedidoId = data.pedido_id;
                
                // Cargar productos del proveedor
                await this.cargarProductos(id);
                
                this.paso = 2;
            } catch (error) {
                console.error('Error:', error);
                this.error = '❌ Error al seleccionar proveedor. Intentá de nuevo.';
            } finally {
                this.cargando = false;
            }
        },
        
        // Cargar productos del proveedor
        async cargarProductos(proveedorId) {
            try {
                const response = await fetch(`${CONFIG.API_URL}/api/productos/proveedor/${proveedorId}`);
                if (!response.ok) throw new Error('Error al cargar productos');
                
                this.productos = await response.json();
                
                // Inicializar cantidades
                this.productos.forEach(p => {
                    this.cantidades[p.id] = 0;
                });
            } catch (error) {
                console.error('Error:', error);
                this.error = '❌ Error al cargar productos.';
            }
        },
        
        // Cambiar cantidad de un producto
        cambiarCantidad(productoId, delta) {
            const nuevaCant = (this.cantidades[productoId] || 0) + delta;
            if (nuevaCant >= 0 && nuevaCant <= 999) {
                this.cantidades[productoId] = nuevaCant;
            }
        },
        
        // Siguiente paso
        siguientePaso() {
            if (!this.tieneProductos) {
                alert('Agregá al menos un producto al pedido');
                return;
            }
            
            // Guardar cantidades en el backend
            this.guardarDetallesPedido();
            this.paso = 3;
        },
        
        // Guardar detalles del pedido
        async guardarDetallesPedido() {
            try {
                const detalles = this.productos
                    .filter(p => (this.cantidades[p.id] || 0) > 0)
                    .map(p => ({
                        producto_id: p.id,
                        cantidad_cajas: this.cantidades[p.id],
                        observaciones: ''
                    }));
                
                const response = await fetch(`${CONFIG.API_URL}/pedido/${this.pedidoId}/detalles`, {
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                    },
                    body: JSON.stringify({ detalles })
                });
                
                if (!response.ok) throw new Error('Error al guardar detalles');
            } catch (error) {
                console.error('Error:', error);
                alert('Error al guardar el pedido. Intentá de nuevo.');
            }
        },
        
        // Generar PDF
        generarPDF() {
            if (!this.pedidoId) {
                alert('No hay pedido activo');
                return;
            }
            
            // Abrir PDF en nueva ventana
            window.open(`${CONFIG.API_URL}/pedido/${this.pedidoId}/pdf`, '_blank');
        },
        
        // Enviar por WhatsApp
        enviarWhatsApp() {
            if (!this.pedidoId) {
                alert('No hay pedido activo');
                return;
            }
            
            // Generar mensaje
            const mensaje = this.generarMensajeWhatsApp();
            const numero = CONFIG.WHATSAPP_NUMBER;
            
            // Abrir WhatsApp
            const url = `https://wa.me/${numero}?text=${encodeURIComponent(mensaje)}`;
            window.open(url, '_blank');
        },
        
        // Generar mensaje para WhatsApp
        generarMensajeWhatsApp() {
            const items = this.productos
                .filter(p => (this.cantidades[p.id] || 0) > 0)
                .map(p => `• ${p.nombre}: ${this.cantidades[p.id]} cajas`);
            
            return `📦 *Pedido para ${this.proveedorSeleccionado}*\n` +
                   `📅 Fecha: ${new Date().toLocaleDateString('es-AR')}\n\n` +
                   `${items.join('\n')}\n\n` +
                   `Total: ${this.totalProductos} productos\n` +
                   `📍 Pedido #${this.pedidoId}`;
        },
        
        // Nuevo pedido
        nuevoPedido() {
            this.paso = 1;
            this.productos = [];
            this.cantidades = {};
            this.pedidoId = null;
            this.proveedorId = null;
            this.proveedorSeleccionado = null;
        },
        
        // Volver a paso 1
        volverPaso1() {
            if (confirm('¿Seguro que querés cancelar este pedido?')) {
                this.nuevoPedido();
            }
        },
        
        // Volver a paso 2
        volverPaso2() {
            this.paso = 2;
        },
        
        // Computed properties
        get totalProductos() {
            return this.productos
                .filter(p => (this.cantidades[p.id] || 0) > 0)
                .length;
        },
        
        get tieneProductos() {
            return this.totalProductos > 0;
        },
        
        get resumenProductos() {
            return this.productos
                .filter(p => (this.cantidades[p.id] || 0) > 0)
                .map(p => ({
                    id: p.id,
                    nombre: p.nombre,
                    cantidad: this.cantidades[p.id]
                }));
        },
        
        get fechaActual() {
            return new Date().toLocaleDateString('es-AR', {
                weekday: 'long',
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        }
    };
}