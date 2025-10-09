const http = require('http')
const fs = require('fs')


const mime = {
    'html': 'text/html',
    'css': 'text/css',
    'jpg': 'image/jpg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'ico': 'image/x-icon',
    'mp3': 'audio/mpeg3',
    'mp4': 'video/mp4'
}

const servidor = http.createServer((pedido, respuesta) => {
    const url = new URL('http://localhost:8888' + pedido.url)
    let camino = './public' + url.pathname
    if (camino == './public/' || camino == './public')
        camino = './public/index.html'
    console.log(`Solicitud: ${pedido.method} ${url.pathname}`)
    encaminar(pedido, respuesta, camino, url.pathname)
})

servidor.listen(8888, () => {
    console.log('Servidor AgroTrack iniciado en puerto 8888')
})

function encaminar(pedido, respuesta, camino, ruta) {
    switch (ruta) {
        case '/':
            paginaInicio(respuesta, './public/index.html')
            break
        case '/login':
            if (pedido.method === 'GET') {
                paginaInicio(respuesta, './public/login.html')
            } else {
                error400(respuesta)
            }
            break
        case '/auth/recuperar':
            if (pedido.method === 'POST') {
                procesarLogin(pedido, respuesta)
            } else {
                error400(respuesta)
            }
            break
        case '/contacto':
            if (pedido.method === 'GET') {
                paginaInicio(respuesta, './public/contacto.html')
            } else {
                error400(respuesta)
            }
            break
        case '/contacto/cargar':
            if (pedido.method === 'POST') {
                guardarContacto(pedido, respuesta)
            } else {
                error400(respuesta)
            }
            break
        case '/contacto/listar':
            if (pedido.method === 'GET') {
                listarConsultas(respuesta)
            } else {
                error400(respuesta)
            }
            break
        default:
            // Servir archivos estáticos (archivo ya construido en `camino`)
            // si existe en ./public, servirlo; si no, 404
            if (camino.startsWith('./public')) {
                paginaInicio(respuesta, camino)
            } else {
                error400(respuesta)
            }
    }
}

function paginaInicio(respuesta, archivo) {
    if (archivo === 'public/') {
        archivo = 'public/index.html'
    }
    fs.stat(archivo, (error, stats) => {
        if (!error && stats.isFile()) {
            fs.readFile(archivo, (error, contenido) => {
                if (error) {
                    errorInterno500(respuesta)
                } else {
                    const extension = archivo.split('.').pop()
                    const mimearchivo = mime[extension] || 'text/plain'
                    respuesta.writeHead(200, { 'Content-Type': mimearchivo })
                    respuesta.write(contenido)
                    respuesta.end()
                }
            })
        } else {
            error400(respuesta)
        }
    })
}

function procesarLogin(pedido, respuesta) {
    let cuerpo = ''
    pedido.on('data', (datosParciales) => {
        cuerpo += datosParciales.toString()
    })

    pedido.on('end', () => {
        try {
            const formulario = new URLSearchParams(cuerpo)
            const usuario = formulario.get('usuario') || 'No proporcionado'
            const clave = formulario.get('clave') || 'No proporcionada'
            const htmlRespuesta = `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Login - AgroTrack</title>

</head>
<body>
    <div class="container">
        <h1>Datos de Login Recibidos</h1>
        <div class="datos-login">
            <p><strong>Usuario:</strong> ${usuario || 'No proporcionado'}</p>
            <p><strong>Clave:</strong> ${clave || 'No proporcionada'}</p>
        </div>
        <a href="/" class="btn">Volver al Inicio</a>
    </div>
</body>
</html>`
            respuesta.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
            respuesta.write(htmlRespuesta)
            respuesta.end()
        } catch (error) {
            console.error('Error procesando login:', error)
            errorInterno500(respuesta)
        }
    })
}

function guardarContacto(pedido, respuesta) {
    let cuerpo = ''

    pedido.on('data', (datosParciales) => {
        cuerpo += datosParciales.toString()
    })

    pedido.on('end', () => {
        try {
            const formulario = new URLSearchParams(cuerpo)
            const nombre = formulario.get('nombre')
            const email = formulario.get('email')
            const mensaje = formulario.get('mensaje')
            const fecha = new Date().toLocaleString('es-AR')
            const textoConsulta = `
-------------------------
Fecha: ${fecha}
Nombre: ${nombre}
Email: ${email}
Mensaje: ${mensaje}
-------------------------
`
            // Asegurarse que la carpeta data existe
            if (!fs.existsSync('data')) {
                fs.mkdirSync('data')
            }

            fs.appendFile('data/consultas.txt', textoConsulta, (error) => {
                if (error) {
                    console.error('Error guardando consulta:', error)
                    errorInterno500(respuesta)
                } else {
                    const htmlRespuesta = `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Gracias - AgroTrack</title>
    <link rel="stylesheet" href="style.css">
</head>
<body>
    <div class="container">
        <h1>¡Gracias por contactarnos!</h1>
        <p>Hemos recibido tu mensaje y te responderemos a la brevedad.</p>
        <div class="acciones">
            <a href="/" class="btn">Volver al Inicio</a>
            <a href="/contacto.html" class="btn">Enviar otro mensaje</a>
            <a href="/contacto/listar" class="btn">Ver todas las consultas</a>
        </div>
    </div>
</body>
</html>`

                    respuesta.writeHead(200, { 'Content-Type': 'text/html' })
                    respuesta.write(htmlRespuesta)
                    respuesta.end()
                }
            })

        } catch (error) {
            console.error('Error procesando contacto:', error)
            errorInterno500(respuesta)
        }
    })
}

function listarConsultas(respuesta) {
    const archivoConsultas = 'data/consultas.txt'

    fs.readFile(archivoConsultas, 'utf8', (error, contenido) => {
        let htmlContenido = ''

        if (error) {
            if (error.code === 'ENOENT') {
                // Archivo no existe = no hay consultas
                htmlContenido = '<p class="sin-consultas">Aún no hay consultas</p>'
            } else {
                console.error('Error leyendo consultas:', error)
                errorInterno500(respuesta)
                return
            }
        } else if (contenido.trim() === '') {
            htmlContenido = '<p class="sin-consultas">Aún no hay consultas</p>'
        } else {
            htmlContenido = `<pre class="consultas">${contenido}</pre>`
        }

        const htmlRespuesta = `
<!DOCTYPE html>
<html lang="es">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Consultas - AgroTrack</title>
    <link rel="stylesheet" href="estilos.css">
</head>
<body>
    <div class="container">
        <h1>Consultas Recibidas</h1>
        ${htmlContenido}
        <div class="acciones">
            <a href="/" class="btn">Volver al Inicio</a>
            <a href="/contacto.html" class="btn">Nueva Consulta</a>
        </div>
    </div>
</body>
</html>`

        respuesta.writeHead(200, { 'Content-Type': 'text/html' })
        respuesta.write(htmlRespuesta)
        respuesta.end()
    })
}

function error400(respuesta) {
    respuesta.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' })
    respuesta.write('<!doctype html><html><head></head><body>400 - Recurso inexistente</body></html>')
    respuesta.end()
}

function errorInterno500(respuesta) {
    respuesta.writeHead(500, { 'Content-Type': 'text/html; charset=utf-8' })
    respuesta.write('<!doctype html><html><head></head><body>500 - Error interno del servidor</body></html>')
    respuesta.end()
}
