import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const OUT = join('monografia', '_src')
rmSync(OUT, { recursive: true, force: true })
mkdirSync(join(OUT, 'word', '_rels'), { recursive: true })
mkdirSync(join(OUT, '_rels'), { recursive: true })

const esc = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')

// Convierte **negrita**, *cursiva* y quita los acentos graves de `codigo`.
function runs(texto, base = {}) {
  const limpio = String(texto).replace(/`([^`]+)`/g, '$1')
  const partes = limpio.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g).filter((p) => p !== '')
  return partes
    .map((parte) => {
      const negrita = parte.startsWith('**') && parte.endsWith('**')
      const cursiva = !negrita && parte.startsWith('*') && parte.endsWith('*')
      const t = negrita ? parte.slice(2, -2) : cursiva ? parte.slice(1, -1) : parte
      return `<w:r><w:rPr>${rPr({ ...base, negrita, cursiva: cursiva || base.cursiva })}</w:rPr><w:t xml:space="preserve">${esc(t)}</w:t></w:r>`
    })
    .join('')
}

function rPr({ negrita = false, cursiva = false, tamano = null, color = null, fuente = null } = {}) {
  let x = ''
  if (fuente) x += `<w:rFonts w:ascii="${fuente}" w:hAnsi="${fuente}" w:cs="${fuente}"/>`
  if (negrita) x += '<w:b/><w:bCs/>'
  if (cursiva) x += '<w:i/><w:iCs/>'
  if (color) x += `<w:color w:val="${color}"/>`
  if (tamano) x += `<w:sz w:val="${tamano}"/><w:szCs w:val="${tamano}"/>`
  return x
}

function parrafo(
  texto,
  {
    estilo = null,
    jc = 'both',
    sangria = true,
    pagina = false,
    negrita = false,
    cursiva = false,
    tamano = null,
    color = null,
    despues = 120,
    linea = 360,
    keepNext = false,
    antes = 0,
    nivel = null,
    sangriaIzq = null,
    sangriaFrancesa = null,
  } = {},
) {
  let pPr = ''
  if (estilo) pPr += `<w:pStyle w:val="${estilo}"/>`
  if (keepNext) pPr += '<w:keepNext/>'
  if (pagina) pPr += '<w:pageBreakBefore/>'
  pPr += `<w:spacing w:before="${antes}" w:after="${despues}" w:line="${linea}" w:lineRule="auto"/>`
  if (sangriaFrancesa !== null)
    pPr += `<w:ind w:left="${sangriaIzq ?? 720}" w:hanging="${sangriaFrancesa}"/>`
  else if (sangriaIzq !== null) pPr += `<w:ind w:left="${sangriaIzq}"/>`
  else if (sangria) pPr += '<w:ind w:firstLine="709"/>'
  pPr += `<w:jc w:val="${jc}"/>`
  if (nivel !== null) pPr += `<w:outlineLvl w:val="${nivel}"/>`
  return `<w:p><w:pPr>${pPr}</w:pPr>${runs(texto, { negrita, cursiva, tamano, color })}</w:p>`
}

const h1 = (t, pagina = true) =>
  parrafo(t, { estilo: 'Titulo1', jc: 'center', sangria: false, pagina, antes: 0, despues: 240, keepNext: true, nivel: 0 })
const h2 = (t) =>
  parrafo(t, { estilo: 'Titulo2', jc: 'left', sangria: false, antes: 240, despues: 120, keepNext: true, nivel: 1 })
const h3 = (t) =>
  parrafo(t, { estilo: 'Titulo3', jc: 'left', sangria: false, antes: 180, despues: 100, keepNext: true, nivel: 2 })
const p = (t, o = {}) => parrafo(t, o)
const bullet = (t) => parrafo('•   ' + t, { sangriaIzq: 709, sangriaFrancesa: 283, despues: 80 })
const num = (i, t) => parrafo(`${i}.  ` + t, { sangriaIzq: 709, sangriaFrancesa: 283, despues: 80 })
const caption = (t) => parrafo(t, { jc: 'center', sangria: false, cursiva: true, tamano: 20, despues: 240, linea: 240 })
const hueco = (t) =>
  parrafo(`⟦ ${t} ⟧`, { jc: 'center', sangria: false, cursiva: true, tamano: 18, color: '7F7F7F', linea: 240, despues: 60 })
const vacio = () => '<w:p/>'

function tabla(filas, anchos) {
  const total = anchos.reduce((a, b) => a + b, 0)
  const borde = (lado) =>
    `<w:${lado} w:val="single" w:sz="4" w:space="0" w:color="808080"/>`
  let x = `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:jc w:val="center"/>`
  x += `<w:tblBorders>${['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map(borde).join('')}</w:tblBorders>`
  x += '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="60" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="60" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tblCellMar></w:tblPr>'
  x += `<w:tblGrid>${anchos.map((a) => `<w:gridCol w:w="${a}"/>`).join('')}</w:tblGrid>`
  filas.forEach((fila, i) => {
    const cabecera = i === 0
    x += '<w:tr>'
    if (cabecera) x += '<w:trPr><w:tblHeader/></w:trPr>'
    fila.forEach((celda, j) => {
      x += `<w:tc><w:tcPr><w:tcW w:w="${anchos[j]}" w:type="dxa"/>`
      if (cabecera) x += '<w:shd w:val="clear" w:color="auto" w:fill="D9D9D9"/>'
      x += '<w:vAlign w:val="center"/></w:tcPr>'
      x += `<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>${runs(
        String(celda),
        { negrita: cabecera, tamano: 19 },
      )}</w:p></w:tc>`
    })
    x += '</w:tr>'
  })
  return x + '</w:tbl>' + vacio()
}

function campoIndice() {
  return (
    '<w:p><w:pPr><w:spacing w:before="0" w:after="120" w:line="360" w:lineRule="auto"/></w:pPr>' +
    '<w:r><w:fldChar w:fldCharType="begin" w:dirty="true"/></w:r>' +
    '<w:r><w:instrText xml:space="preserve">TOC \\o "1-3" \\h \\z \\u</w:instrText></w:r>' +
    '<w:r><w:fldChar w:fldCharType="separate"/></w:r>' +
    '<w:r><w:rPr><w:i/></w:rPr><w:t xml:space="preserve">Haga clic aquí y presione F9 (o Referencias &gt; Actualizar tabla) para generar el índice automático.</w:t></w:r>' +
    '<w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>'
  )
}

const T = (f) => f

const cuerpo = []
const add = (...x) => cuerpo.push(...x)

// ─────────────────────────── PORTADA ───────────────────────────
add(
  parrafo('UNIVERSIDAD MAYOR REAL Y PONTIFICIA DE', { jc: 'center', sangria: false, negrita: true, despues: 0, linea: 240 }),
  parrafo('SAN FRANCISCO XAVIER DE CHUQUISACA', { jc: 'center', sangria: false, negrita: true, despues: 120, linea: 240 }),
  parrafo('FACULTAD DE CIENCIAS Y TECNOLOGÍA', { jc: 'center', sangria: false, negrita: true, despues: 0, linea: 240 }),
  parrafo('CARRERA DE INFORMÁTICA – TÉCNICO UNIVERSITARIO SUPERIOR', { jc: 'center', sangria: false, negrita: true, despues: 360, linea: 240 }),
  hueco('Insertar el escudo de la Universidad (imagen centrada, ~4 cm de ancho)'),
  parrafo('MONOGRAFÍA', { jc: 'center', sangria: false, negrita: true, despues: 240, linea: 240 }),
  parrafo(
    'APLICACIÓN MÓVIL PARA LA GESTIÓN DE VENTAS Y CONTROL DE INVENTARIO DE PANTALLAS EN LA TIENDA “DNC” DE LA CIUDAD DE SUCRE',
    { jc: 'center', sangria: false, negrita: true, despues: 360, linea: 360 },
  ),
  parrafo('LA MONOGRAFÍA ES PARA OPTAR AL TÍTULO DE T.S. INFORMÁTICA', { jc: 'center', sangria: false, despues: 360, linea: 240 }),
  parrafo('DAZA MAMANI NELSON ELIAS', { jc: 'center', sangria: false, negrita: true, despues: 240, linea: 240 }),
  parrafo('SUCRE – BOLIVIA', { jc: 'center', sangria: false, negrita: true, despues: 0, linea: 240 }),
  parrafo('2026', { jc: 'center', sangria: false, negrita: true, linea: 240 }),
)

// ─────────────────────────── DEDICATORIA ───────────────────────────
add(
  h1('DEDICATORIA'),
  parrafo('A mis padres,', { jc: 'center', sangria: false }),
  parrafo('Elías y Virginia,', { jc: 'center', sangria: false }),
  parrafo('por alentarme a mejorar cada vez,', { jc: 'center', sangria: false }),
  parrafo('y aconsejarme en las decisiones importantes.', { jc: 'center', sangria: false }),
)

// ─────────────────────────── AGRADECIMIENTOS ───────────────────────────
add(
  h1('AGRADECIMIENTOS'),
  p(
    'La culminación de esta monografía representa el resultado de un arduo esfuerzo individual, constancia y determinación para superar los retos presentados a lo largo de mi formación académica. Este logro personal no habría sido posible sin el respaldo incondicional de mi familia; por ello, expreso mi más sincero agradecimiento a mi madre y a mi padre, quienes han sido mi mayor motivación y apoyo fundamental en cada paso de mi vida. Gracias por su comprensión, consejos y aliento permanente para seguir adelante a pesar de las dificultades.',
  ),
)

// ─────────────────────────── ÍNDICE ───────────────────────────
add(h1('ÍNDICE'), campoIndice())

// ─────────────────────────── CAPÍTULO I ───────────────────────────
add(
  h1('CAPÍTULO I'),
  h1('INTRODUCCIÓN', false),
  h2('1.1. ANTECEDENTES'),
  p(
    'Para el desarrollo de la presente monografía se revisaron investigaciones previas a nivel local, nacional e internacional vinculadas con la implementación de soluciones informáticas y aplicaciones móviles orientadas al control de inventarios y a la gestión de ventas. Estos antecedentes permiten fundamentar la viabilidad técnica del proyecto y establecer los criterios funcionales necesarios para optimizar las operaciones comerciales de la tienda “DNC”.',
  ),
  p(
    'En el ámbito local se consultó el portal oficial del Sistema de Bibliotecas de la Universidad Mayor, Real y Pontificia de San Francisco Xavier de Chuquisaca (USFX). En este repositorio destaca el documento normativo titulado “Análisis de las causas administrativas, logísticas y de inventarios”. Este trabajo constituye una guía metodológica relevante al explicar cómo la deficiente organización física y la ausencia de sistemas automatizados de inventario generan fallas operativas en los comercios de la región. Su aporte principal a la presente investigación radica en establecer las reglas básicas para reorganizar un almacén y estructurar el control de la mercadería antes de efectuar la transición hacia una plataforma digital (Quispe, 2026).',
  ),
  p(
    'A nivel nacional se revisó el proyecto de grado alojado en el repositorio institucional de la Universidad Pública de El Alto (UPEA), titulado “Aplicación móvil de control de inventarios mediante código QR”, desarrollado el año 2020. Este estudio detalla paso a paso el diseño e implementación de una herramienta para dispositivos móviles enfocada en fiscalizar el stock disponible en tiempo real. Dicho documento sirve como base referencial para el presente desarrollo al demostrar en la práctica que sustituir los cuadernos de papel por una plataforma móvil agiliza notablemente la generación de reportes y optimiza la administración comercial del negocio (Patty, 2020).',
  ),
  p(
    'En el contexto internacional se tomó como referencia una investigación alojada en el portal académico CONCYTEC / Alicia (repositorio de la Universidad César Vallejo), titulada “Aplicación móvil basada en plataforma Android para el proceso de control de inventario integrado con código QR”. A través de pruebas en entornos reales, este estudio comprobó que implementar una aplicación móvil en tiendas de venta directa (retail) optimiza directamente el desempeño operativo de los administradores. Su mayor contribución para esta propuesta consiste en demostrar que el uso de tecnologías móviles reduce el tiempo de atención al cliente y mejora la trazabilidad de los productos desde su ingreso al almacén hasta su despacho final (Farfán, 2020).',
  ),
  p(
    'A diferencia de los trabajos citados, que centran su aporte en la lectura de códigos QR, la presente monografía se orienta a un comercio de una sola sucursal que comercializa exclusivamente pantallas de reemplazo, donde el problema crítico no es la lectura del código, sino la ausencia de un catálogo único que relacione cada pantalla con su marca, modelo, calidad y precio, y la ausencia de un registro confiable del stock y de las ventas.',
  ),

  h2('1.2. PLANTEAMIENTO DEL PROBLEMA'),
  p(
    'En la observación directa realizada a los establecimientos dedicados a la comercialización de pantallas para dispositivos móviles en la ciudad de Sucre, se identificó que el 90 % de los registros operativos de la tienda “DNC” se realizan de forma manual en cuadernos y notas de papel, lo que genera una elevada dispersión de datos. Los encargados tardan un promedio de 8 a 12 minutos en ubicar una pieza física en el almacén y verificar su disponibilidad real, lo que ocasiona la pérdida aproximada del 15 % de las ventas potenciales debido a la demora en la atención a clientes y técnicos.',
  ),
  p(
    'Al realizar los cálculos de manera mental o con una calculadora básica, se constató un margen de error del 10 % en los cobros diarios y en la emisión de notas de venta. Esta situación se agrava porque los precios se actualizan de forma verbal o en listas impresas que no siempre coinciden con el precio vigente, de modo que dos vendedores pueden cobrar valores distintos por la misma pantalla el mismo día.',
  ),
  p(
    'Asimismo, la ausencia de un catálogo estructurado obliga al vendedor a memorizar qué modelo de teléfono admite cada pantalla, con qué calidad (Original, OLED, Incell o LCD/TFT) y si incluye o no el marco (frame). Cuando el dato se confunde, el cliente descubre la incompatibilidad al intentar la reparación, lo que eleva la tasa de devoluciones y deteriora la confianza en el negocio.',
  ),
  p(
    'Además, al no existir un registro formal de repuestos con defectos de fábrica, las garantías se manejan de manera empírica, sin fecha de compra ni vínculo con la venta original, lo que genera constantes fricciones con los proveedores al momento de reclamar reposiciones. Por último, los técnicos frecuentes carecen de un historial sistematizado de sus adquisiciones, y el propietario de la tienda “DNC” desconoce con exactitud la rotación real de su mercadería y sus ingresos netos mensuales, lo que limita severamente la toma de decisiones fundamentadas para nuevas importaciones.',
  ),
  hueco('Insertar la Ilustración 1 (diagrama de Ishikawa). Ver descripción en el anexo.'),
  caption('Ilustración 1 – Diagrama de Ishikawa (causa-efecto) del proceso actual de la tienda “DNC”'),

  h2('1.3. FORMULACIÓN DEL PROBLEMA'),
  p(
    '¿De qué manera se podrá optimizar la gestión de ventas y el control de inventario de pantallas en la tienda “DNC” de la ciudad de Sucre?',
    { negrita: false },
  ),

  h2('1.4. OBJETIVOS'),
  h3('1.4.1. OBJETIVO GENERAL'),
  p(
    'Desarrollar una aplicación móvil para Android, soportada por una API REST y una base de datos relacional, que digitalice la gestión de ventas y el control de inventario de pantallas en la tienda “DNC” de la ciudad de Sucre.',
  ),
  h3('1.4.2. OBJETIVOS ESPECÍFICOS'),
  bullet(
    'Identificar los problemas, oportunidades, requerimientos y necesidades del modelo de negocio y de los procesos actuales de la tienda “DNC”, mediante la recopilación de información sobre los procesos de venta, reposición de mercadería y almacenamiento de pantallas.',
  ),
  bullet(
    'Diseñar el sistema elaborando la estructura normalizada de la base de datos, la arquitectura en tres capas, los diagramas de flujo y las interfaces de usuario, garantizando un procesamiento eficiente de la información.',
  ),
  bullet(
    'Elaborar el prototipo funcional integrando la aplicación móvil con la API y la base de datos relacional, de manera que el catálogo, el stock y las ventas se mantengan sincronizados y se elimine la dispersión de datos.',
  ),
  bullet(
    'Realizar pruebas de funcionamiento con datos reales del inventario de la tienda, verificando la exactitud de los cálculos y la reducción de los tiempos de atención, y generar el paquete instalable (APK) firmado para su uso en los dispositivos del negocio.',
  ),

  h2('1.5. JUSTIFICACIÓN'),
  p(
    'El desarrollo de una aplicación móvil para la gestión de ventas, inventario y precios de pantallas en la tienda “DNC” se justifica por la necesidad de contar con una forma más organizada de administrar la información relacionada con las actividades diarias del negocio. Actualmente, el registro manual de las ventas, el control del inventario y la consulta de precios dificultan el manejo de la información y generan errores durante la atención a los clientes.',
  ),
  h3('1.5.1. JUSTIFICACIÓN SOCIAL'),
  p(
    'El proyecto facilitará la labor diaria de los operadores del sistema (vendedores y encargados de almacén), reduciendo su carga laboral manual y el estrés operativo en horas de alta demanda. Asimismo, brindará un servicio de venta transparente, rápido y confiable tanto a los técnicos reparadores frecuentes como al cliente final, fortaleciendo la relación comercial y la satisfacción del usuario.',
  ),
  h3('1.5.2. JUSTIFICACIÓN ECONÓMICA'),
  p(
    'La automatización del cálculo de importes eliminará el margen de error del 10 % en las transacciones diarias y evitará la pérdida del 15 % de clientes por demoras en la búsqueda de repuestos. Además, al contar con un precio único por producto y con información confiable sobre el stock y la rotación de mercadería, el propietario podrá optimizar su capital de inversión en futuras importaciones y reducir pérdidas por reposiciones mal registradas.',
  ),
  h3('1.5.3. JUSTIFICACIÓN TÉCNICA'),
  p(
    'La monografía se justifica técnicamente porque introduce un sistema de información transaccional móvil conectado a una base de datos relacional centralizada. Mediante una arquitectura en tres capas, una API REST con autenticación por tokens y el empaquetado del frontend web como aplicación Android instalable, se sustituyen los métodos empíricos en papel y se estructuran adecuadamente las relaciones entre pantallas, modelos, calidades, existencias y ventas, sin necesidad de adquirir equipos especializados: la tienda utiliza el teléfono o la tablet que ya posee y la computadora de escritorio como servidor.',
  ),
  h3('1.5.4. JUSTIFICACIÓN ACADÉMICA'),
  p(
    'El desarrollo de la presente monografía permite aplicar de manera integral los conocimientos teóricos y prácticos adquiridos durante la formación en la Carrera de Informática (Técnico Universitario Superior) de la Universidad Mayor, Real y Pontificia de San Francisco Xavier de Chuquisaca. Específicamente, consolida competencias en análisis y diseño de sistemas, modelado de bases de datos relacionales, programación orientada a objetos, arquitectura cliente-servidor, desarrollo web y empaquetado de aplicaciones móviles, articulando el rigor metodológico universitario con la resolución de un problema real del sector comercial de la ciudad de Sucre.',
  ),

  h2('1.6. METODOLOGÍA DE INVESTIGACIÓN'),
  h3('1.6.1. Enfoque y técnicas de investigación'),
  p(
    'La presente investigación adopta un enfoque descriptivo y aplicado, orientado a diagnosticar y caracterizar la situación actual de los procesos de venta, almacenamiento y control de existencias en la tienda “DNC”, para posteriormente diseñar y construir una solución tecnológica funcional. Para el levantamiento de información se emplearon las siguientes técnicas e instrumentos:',
  ),
  bullet(
    'Observación directa: permitió registrar en el entorno real el flujo operativo diario, los tiempos invertidos en la búsqueda física de pantallas (8 a 12 minutos) y las dificultades en la emisión de notas de venta manuales.',
  ),
  bullet(
    'Entrevista estructurada: aplicada al propietario y al personal de mostrador de la tienda “DNC” con el objetivo de relevar las reglas del negocio, la forma de fijar y actualizar los precios, los criterios de clasificación de las pantallas (marca, modelo, calidad, marco) y los requerimientos específicos del sistema.',
  ),
  bullet(
    'Análisis documental: revisión de los cuadernos de registro, notas de venta físicas y facturas de compra de los proveedores para identificar las entidades, atributos y relaciones necesarios en el diseño de la base de datos.',
  ),
  h3('1.6.2. Fases de desarrollo de la propuesta (Modelo de Prototipado)'),
  p(
    'Para no arriesgar la operatividad ni el capital del negocio con la implementación de un sistema “a ciegas”, el desarrollo del software se ejecutó bajo la Metodología de Prototipado. Este enfoque permite construir modelos iterativos e interactivos que se alinean directamente con los objetivos específicos del proyecto, garantizando que el usuario final valide cada avance antes de la codificación definitiva:',
  ),
  p(
    '**Fase 1: Recopilación de requisitos y análisis.** Acercamiento directo con el propietario y los operadores de “DNC” para comprender sus puntos críticos diarios (lentitud en la búsqueda, confusión de modelos y control de existencias). Como resultado se obtiene el documento de especificación de requerimientos funcionales y no funcionales.',
  ),
  p(
    '**Fase 2: Diseño del sistema y prototipos visuales.** Traducción de los requerimientos en diagramas de flujo, en el esquema relacional de la base de datos y en maquetas visuales (wireframes) de la interfaz móvil: catálogo con filtros, carrito de ventas, inventario y compras. Estas maquetas se presentaron al propietario para su retroalimentación temprana.',
  ),
  p(
    '**Fase 3: Desarrollo de los módulos funcionales.** Una vez aprobado el prototipo visual se programó el código fuente de los módulos principales (acceso y usuarios, catálogo, inventario, ventas, compras y catálogo maestro), integrando la aplicación con el servidor y la base de datos relacional. En esta fase también se empaquetó la aplicación como APK para Android y se automatizó el arranque del entorno con un único comando.',
  ),
  p(
    '**Fase 4: Simulación experimental y validación.** Ejecución de pruebas controladas con datos reales de la tienda (inventario físico, precios de mercado y movimientos de venta y compra) para certificar la precisión de los cálculos, verificar la reducción de los tiempos de búsqueda y confirmar la instalación y el funcionamiento del APK firmado en los dispositivos del negocio.',
  ),
  hueco('Insertar la Ilustración 2 (esquema iterativo de las cuatro fases). Ver descripción en el anexo.'),
  caption('Ilustración 2 – Esquema iterativo de las cuatro fases del Modelo de Prototipado aplicado al sistema de la tienda “DNC”'),
)

// ─────────────────────────── CAPÍTULO II ───────────────────────────
add(
  h1('CAPÍTULO II'),
  h1('MARCO TEÓRICO', false),

  h2('2.1. SISTEMAS DE INFORMACIÓN'),
  p(
    'Un sistema de información es un conjunto organizado de componentes interrelacionados que recopilan, procesan, almacenan y distribuyen información para apoyar la toma de decisiones, la coordinación y el control dentro de una organización. Estos componentes integran personas, procedimientos operativos, datos estructurados y recursos tecnológicos que trabajan de manera sinérgica (Laudon & Laudon, 2021).',
  ),
  p(
    'En el ámbito comercial, los sistemas de información transaccionales permiten registrar las operaciones diarias —como compras, ventas y movimientos de almacén— transformando datos dispersos en información gerencial confiable. Su implementación elimina la redundancia de registros y proporciona métricas oportunas para evaluar el rendimiento económico del negocio.',
  ),

  h2('2.2. INGENIERÍA DE SOFTWARE Y CICLO DE VIDA (SDLC)'),
  p(
    'En el contexto de la gestión empresarial y tecnológica, el software representa mucho más que un conjunto de líneas de código ejecutable; constituye un ecosistema completo que abarca programas informáticos, estructuras de datos subyacentes, reglas lógicas y documentación técnica. Para evitar el fracaso en la construcción de estas soluciones, la ingeniería de software proporciona un enfoque metódico, sistemático, disciplinado y cuantificable que integra principios de diseño estructurado para asegurar que el sistema sea escalable, seguro y acorde a las necesidades del negocio (Sommerville, 2011).',
  ),
  p(
    'Por su parte, el Ciclo de Vida del Desarrollo de Software (SDLC) es el marco conceptual que establece las etapas secuenciales o iterativas por las que transita un sistema desde su concepción hasta su puesta en marcha y mantenimiento: identificación del problema, análisis de requerimientos, diseño arquitectónico, codificación, pruebas de calidad e implantación (Pressman, 2010).',
  ),

  h2('2.3. GESTIÓN DE INVENTARIOS Y CONTROL DE STOCK'),
  p(
    'La gestión de inventarios comprende el conjunto de procesos destinados al registro, seguimiento, ubicación y control de las existencias físicas que posee una empresa comercial. Su objetivo principal es garantizar la disponibilidad oportuna de los productos manteniendo un equilibrio óptimo entre la oferta y la demanda, evitando tanto el desabastecimiento como el exceso de mercadería inmovilizada (OpenStax, 2026).',
  ),
  p(
    'En comercios especializados en repuestos tecnológicos, el control de stock exige una clasificación rigurosa por atributos técnicos: marca, modelo del teléfono, categoría de la pieza, calidad, color, presencia de marco y un código único que identifique cada referencia. La exactitud entre el inventario lógico registrado en la base de datos y el inventario físico en estantería es indispensable para evitar falsos negativos durante la atención al cliente y para detectar mermas o productos defectuosos. Cuando la tienda posee un solo punto de venta, el inventario se administra como existencias por producto en un almacén único, lo que simplifica el modelo sin perder trazabilidad.',
  ),

  h2('2.4. GESTIÓN DE VENTAS Y ACTUALIZACIÓN DE PRECIOS'),
  p(
    'La gestión de ventas abarca la administración integral de las transacciones comerciales mediante las cuales se transfieren bienes al cliente final. Cada operación de venta vincula información de cabecera (identificador de transacción, fecha, cliente, forma de pago y monto total) con el detalle de los artículos despachados, descontando automáticamente las unidades del inventario disponible (Salesforce, 2023).',
  ),
  p(
    'De forma complementaria, la gestión de precios regula la asignación y actualización de los valores monetarios de cada producto. En negocios dedicados a la importación de repuestos móviles, los precios de venta están sujetos a los costos de adquisición y a la variación del mercado, por lo que una lista de precios única y centralizada evita discrepancias en mostrador y protege el margen de rentabilidad de la empresa (OpenStax, 1999).',
  ),

  h2('2.5. ANÁLISIS, DISEÑO Y REQUERIMIENTOS'),
  p(
    'El análisis y el diseño actúan como el puente crítico entre las necesidades operativas de la tienda y la codificación del software. Durante el análisis se desglosa la problemática operativa para definir los requerimientos funcionales (acciones específicas que debe ejecutar el sistema, como filtrar pantallas por marca, modelo o calidad, registrar una venta con varias líneas, descontar stock o generar el comprobante) y los requerimientos no funcionales (atributos de calidad como tiempos de respuesta inferiores a dos segundos, usabilidad táctil y seguridad de acceso). El diseño técnico traduce estos requerimientos en modelos entidad-relación, diagramas de clases y prototipos de interfaz (Kendall & Kendall, 2011).',
  ),

  h2('2.6. ARQUITECTURA Y CALIDAD DEL SOFTWARE'),
  p(
    'La arquitectura de software constituye el plano estructural que define los módulos del sistema y sus reglas de interacción. Para soluciones empresariales modernas, la Arquitectura en Tres Capas (capa de presentación, capa de lógica de negocio y capa de acceso a datos) representa el estándar adecuado, ya que aísla la interfaz visual de la base de datos, facilita el mantenimiento y refuerza la seguridad frente a accesos no autorizados.',
  ),
  p(
    'La calidad del producto resultante se evalúa bajo estándares internacionales como la norma ISO/IEC 25010, que establece criterios de adecuación funcional, fiabilidad, usabilidad, eficiencia de desempeño y seguridad, garantizando que los cálculos financieros y los saldos de almacén sean exactos y consistentes (Organización Internacional de Normalización, 2011).',
  ),
  hueco('Insertar la Ilustración 3 (arquitectura cliente-servidor en tres capas). Ver descripción en el anexo.'),
  caption('Ilustración 3 – Arquitectura cliente-servidor en tres capas'),

  h2('2.7. TECNOLOGÍAS Y HERRAMIENTAS DE DESARROLLO'),
  h3('2.7.1. Lenguajes de programación web y tipado estricto (JavaScript y TypeScript)'),
  p(
    'JavaScript es el lenguaje de programación estándar para el desarrollo web moderno, ya que permite incorporar interactividad, manipulación dinámica de interfaces y comunicación asíncrona con servidores (Mozilla Developer Network, 2026). Para aplicaciones empresariales escalables, TypeScript extiende la sintaxis de JavaScript añadiendo tipado estático fuerte, interfaces y programación orientada a objetos. El uso de TypeScript tanto en el frontend como en el backend previene errores de tipo en tiempo de compilación, mejora la legibilidad del código y garantiza que las estructuras de datos (productos, ventas y usuarios) mantengan consistencia estricta en todo el sistema (Microsoft Corporation, 2026).',
  ),

  h3('2.7.2. Desarrollo frontend móvil responsivo con Vue.js y Vite'),
  p(
    'Vue.js es un framework progresivo de JavaScript orientado a la construcción de interfaces de usuario reactivas y modulares basadas en componentes reutilizables. Gracias a su sistema de reactividad y a su enfoque Mobile-First (diseño responsivo adaptado a pantallas táctiles), Vue.js permite construir vistas ágiles para el catálogo de pantallas con filtros instantáneos, el carrito de ventas y las tablas de administración. Junto con Vite como empaquetador de módulos de alto rendimiento, con Pinia para el estado centralizado de la sesión y del carrito, y con bibliotecas de componentes como PrimeVue y Bootstrap para la grilla y los formularios, se logra una experiencia fluida con tiempos de carga mínimos en dispositivos móviles (Vite Contributors, 2026) (Vue.js Core Team, 2026).',
  ),

  h3('2.7.3. Desarrollo backend modular con NestJS y servicios RESTful (API)'),
  p(
    'NestJS es un framework progresivo de Node.js construido con TypeScript para desarrollar aplicaciones del lado del servidor eficientes, confiables y escalables. Su arquitectura está inspirada en patrones empresariales modulares, organizando la lógica en módulos, controladores y servicios con inyección de dependencias nativa (Mysliwiec, 2026).',
  ),
  p(
    'En el presente proyecto, NestJS expone una API RESTful organizada en módulos independientes (autenticación, usuarios, pantallas, marcas, modelos, calidades, categorías, almacenes, inventario, ventas, compras y proveedores). La API procesa las peticiones HTTP de la aplicación móvil, valida los datos de entrada mediante objetos de transferencia de datos (DTO), aplica las reglas de negocio (control de roles, descuento de inventario por venta y aumento por compra) y responde mediante el estándar textual ligero JSON, ideal para redes móviles (Crockford, 2006).',
  ),

  h3('2.7.4. Bases de datos relacionales y SGBD PostgreSQL'),
  p(
    'Un Sistema Gestor de Bases de Datos Relacionales organiza la información en tablas interconectadas mediante claves primarias y foráneas, garantizando la integridad referencial y evitando la duplicidad de registros (Elmasri & Navathe, 2010). PostgreSQL es un sistema gestor relacional y objeto-relacional de código abierto reconocido por su robustez, su cumplimiento estricto de las propiedades ACID (atomicidad, consistencia, aislamiento y durabilidad) y su soporte avanzado de concurrencia. Mediante su integración con ORM modernos como TypeORM, PostgreSQL asegura que múltiples ventas simultáneas en la tienda “DNC” actualicen el stock real de pantallas sin inconsistencias ni pérdida de datos (PostgreSQL Global Development Group, 2026).',
  ),

  h3('2.7.5. Herramienta de administración de base de datos DBeaver'),
  p(
    'DBeaver es una herramienta gráfica universal multiplataforma destinada a la administración, consulta y modelado visual de bases de datos relacionales. Mediante su conexión nativa con servidores PostgreSQL, permite inspeccionar esquemas, ejecutar consultas SQL, auditar la integridad de los registros de inventario, realizar respaldos de seguridad y visualizar diagramas entidad-relación de forma gráfica, facilitando la verificación estructural de las tablas de pantallas, inventario, ventas y compras sin depender exclusivamente de la consola de comandos (DBeaver Corporation, 2026).',
  ),
  hueco('Insertar la Ilustración 4 (diagrama entidad-relación generado en DBeaver). Ver descripción en el anexo.'),
  caption('Ilustración 4 – Diagrama entidad-relación de la base de datos en PostgreSQL'),

  h3('2.7.6. Entorno de desarrollo Visual Studio Code y control de versiones Git'),
  p(
    'Visual Studio Code constituye el entorno de desarrollo integrado ligero y extensible que unifica la edición de código TypeScript y Vue, el resaltado de sintaxis, la terminal integrada y la depuración en tiempo real tanto del frontend como del backend (Microsoft Corporation, 2026). De manera complementaria, Git actúa como sistema de control de versiones distribuido, permitiendo registrar el historial evolutivo del código fuente y gestionar ramas de desarrollo aisladas para implementar nuevos módulos sin comprometer la estabilidad del sistema principal (Chacon & Straub, 2014).',
  ),

  h3('2.7.7. Mapeo objeto-relacional con TypeORM'),
  p(
    'Para vincular la lógica orientada a objetos del servidor NestJS con las tablas relacionales de PostgreSQL se emplea TypeORM, un mapeador objeto-relacional nativo para TypeScript. TypeORM permite mapear entidades del negocio —como pantallas, marcas, modelos, calidades, ventas y compras— directamente a tablas de la base de datos, gestionando relaciones de integridad referencial, borrado lógico mediante fechas de eliminación y transacciones seguras sin comprometer el rendimiento del sistema (Mysliwiec, 2026).',
  ),

  h3('2.7.8. Empaquetado móvil con Capacitor'),
  p(
    'Capacitor es un entorno de ejecución que permite empaquetar una aplicación web (HTML, CSS y JavaScript) dentro de un contenedor nativo Android o iOS, de modo que el mismo código del frontend se instala como una aplicación con ícono propio, sin reescribir la interfaz en otro lenguaje. La aplicación resultante se ejecuta en un WebView y utiliza puentes nativos para acceder a funciones del dispositivo que un navegador no ofrece, como el diálogo de impresión del sistema (Capacitor Team, 2026).',
  ),
  p(
    'Este enfoque resulta adecuado para la tienda “DNC” porque permite reutilizar el frontend desarrollado en Vue.js, conservar el backend en la computadora del negocio y distribuir un paquete instalable (APK) firmado digitalmente, sin depender de una tienda de aplicaciones ni de un servidor web público: la aplicación se conecta a la API por la red local de la tienda.',
  ),

  h2('2.8. METODOLOGÍAS ÁGILES VS. TRADICIONALES Y SCRUM'),
  p(
    'Históricamente, las metodologías tradicionales como el Modelo en Cascada exigían completar y documentar rígidamente cada etapa antes de avanzar a la siguiente, resultando poco flexibles ante cambios operativos en comercios dinámicos. Frente a ello surgieron las metodologías ágiles, cimentadas en el Manifiesto Ágil, que priorizan entregas iterativas, colaboración constante con el cliente y adaptación rápida al cambio (Beck et al., 2001). Marcos ágiles como Scrum organizan el trabajo en ciclos cortos (Sprints) con roles definidos (Product Owner, Scrum Master y equipo de desarrollo) para entregar valor funcional de manera temprana (Schwaber & Sutherland, 2020).',
  ),

  h2('2.9. METODOLOGÍA DE PROTOTIPADO'),
  p(
    'El Modelo de Prototipado es un paradigma de ingeniería de software centrado en la construcción rápida de versiones preliminares y evolutivas del sistema (prototipos) para que el usuario final interactúe con ellas, evalúe su usabilidad y valide los requerimientos antes de consolidar el producto definitivo (Pressman, 2010).',
  ),
  h3('2.9.1. Características del Modelo de Prototipado'),
  bullet(
    'Validación temprana: permite al propietario y a los vendedores visualizar pantallas reales en el dispositivo móvil antes de invertir esfuerzo en codificación compleja.',
  ),
  bullet(
    'Reducción de incertidumbre: clarifica detalles técnicos críticos, como la clasificación de las pantallas por marca, modelo y calidad, o la inclusión del marco, que suelen omitirse en las entrevistas iniciales.',
  ),
  bullet(
    'Retroalimentación iterativa: cada observación del usuario se incorpora rápidamente en la siguiente versión del prototipo hasta alcanzar la conformidad total.',
  ),
  h3('2.9.2. Fases de aplicación en el proyecto'),
  p('Su aplicación en la tienda “DNC” se estructura en cuatro etapas cíclicas:'),
  bullet('Recopilación de requisitos: relevamiento de necesidades sobre ventas, inventario, compras y control de usuarios.'),
  bullet('Diseño y prototipado visual: elaboración de wireframes interactivos y diagramas de flujo para aprobación del propietario.'),
  bullet('Construcción e integración: codificación de la aplicación móvil en Vue.js, de la API REST en NestJS y de la base de datos en PostgreSQL, con el empaquetado del APK.'),
  bullet('Simulación experimental: validación funcional con datos reales del almacén antes de la implantación definitiva.'),

  h2('2.10. MARCO CONTEXTUAL'),
  h3('2.10.1. Antecedentes del negocio'),
  p(
    'La tienda “DNC” es un establecimiento comercial dedicado a la importación y comercialización de pantallas para telefonía móvil en la ciudad de Sucre, departamento de Chuquisaca, Bolivia. El negocio surgió como respuesta a la creciente demanda local de componentes para la reparación de teléfonos inteligentes y a la necesidad de abastecer tanto a talleres de servicio técnico como a usuarios finales con piezas de recambio confiables y disponibilidad inmediata.',
  ),
  h3('2.10.2. Ubicación y entorno comercial'),
  p(
    'La tienda “DNC” desarrolla sus actividades comerciales en la ciudad de Sucre, dentro de una zona de alto movimiento comercial y afluencia de técnicos reparadores de dispositivos móviles. Su ubicación estratégica le permite atender de manera directa a talleres especializados y a clientes particulares que requieren soluciones inmediatas para la sustitución de pantallas dañadas.',
  ),
  h3('2.10.3. Actividad comercial y productos'),
  p('La actividad principal de “DNC” consiste en la venta minorista y mayorista de pantallas de reemplazo para dispositivos móviles, destacando especialmente:'),
  bullet('Módulos de pantalla completos (display + táctil) en distintas calidades: Original, OLED, Incell y LCD/TFT.'),
  bullet('Variantes con marco (frame) y sin marco, en diferentes colores, para los modelos de teléfono de mayor circulación en el mercado local.'),
  bullet('Atención preferencial a técnicos frecuentes, que adquieren varias unidades por visita y requieren una verificación rápida de compatibilidad y de existencias.'),
  h3('2.10.4. Estructura organizacional'),
  p('La tienda “DNC” opera bajo una estructura organizacional funcional y directa, en la cual las responsabilidades se distribuyen entre el propietario y el personal de mostrador y almacén:'),
  p('**Propietario / Gerencia General:**', { sangria: false, despues: 60 }),
  bullet('Planificación y gestión de las importaciones de mercadería.'),
  bullet('Definición de los márgenes de ganancia y de la lista única de precios de venta.'),
  bullet('Negociación con proveedores internacionales y supervisión financiera del negocio.'),
  p('**Encargado de ventas y almacén:**', { sangria: false, despues: 60 }),
  bullet('Recepción, clasificación y ubicación física de las pantallas en estantería.'),
  bullet('Atención en mostrador, verificación de la compatibilidad con los equipos de los clientes y cobro de las ventas.'),
  bullet('Registro de las salidas de mercadería y recepción de reclamos por defectos de fábrica.'),
  hueco('Insertar la Ilustración 5 (organigrama). Ver descripción en el anexo.'),
  caption('Ilustración 5 – Organigrama funcional de la estructura organizacional de la tienda “DNC”'),
  h3('2.10.5. Descripción de las operaciones del negocio'),
  num(
    1,
    '**Proceso de venta:** cuando un técnico o cliente solicita una pantalla, el vendedor consulta mentalmente o en cuadernos su existencia, acude al almacén a buscar la caja correspondiente (demorando entre 8 y 12 minutos), verifica visualmente si incluye marco y realiza el cálculo del precio de forma manual o con calculadora básica para emitir una nota de venta en papel.',
  ),
  num(
    2,
    '**Control de inventario:** las existencias se llevan mediante anotaciones manuales en cuadernos de registro. Al no existir codificación digital ni etiquetas, el conteo físico resulta lento y propenso a omisiones cuando se producen varias ventas el mismo día.',
  ),
  num(
    3,
    '**Abastecimiento y garantías:** la reposición de mercadería se decide mediante la observación visual de los estantes vacíos, sin registro del costo ni de la fecha de ingreso. Cuando un técnico devuelve una pantalla por falla de fábrica, el reclamo se anota en notas sueltas, sin trazabilidad de la venta original.',
  ),
  num(
    4,
    '**Administración de precios:** como los repuestos son importados, los precios se ajustan según el costo de reposición. Actualmente el ajuste se comunica de forma verbal al personal o se anota en listas impresas, lo que ocasiona errores de cálculo en el 10 % de los cobros diarios.',
  ),
  hueco('Insertar la Ilustración 6 (diagrama de flujo del proceso actual de venta). Ver descripción en el anexo.'),
  caption('Ilustración 6 – Diagrama de flujo del proceso actual de venta y verificación manual de inventario en la tienda “DNC”'),
  h3('2.10.6. Recursos y medios utilizados'),
  p(
    'Para sus operaciones actuales, la tienda “DNC” depende de recursos físicos tradicionales: cuadernos empastados para el registro de ventas e inventario, talonarios impresos para las notas de venta, etiquetas adhesivas escritas a mano en las cajas de pantallas y calculadoras convencionales para el cierre de caja diario. La única herramienta digital disponible es un teléfono inteligente con acceso a internet y una computadora de escritorio, que constituyen la base sobre la que se apoya la propuesta.',
  ),
  h3('2.10.7. Síntesis del diagnóstico'),
  p(
    'En síntesis, la operación actual de la tienda “DNC” presenta un cuello de botella crítico derivado de la gestión manual del 90 % de sus registros. La demora de 8 a 12 minutos en localizar repuestos provoca la pérdida del 15 % de las ventas potenciales, mientras que la ausencia de un catálogo único de pantallas eleva las devoluciones por incompatibilidad y la falta de trazabilidad en las garantías genera pérdidas económicas. Esta situación evidencia la necesidad de implementar la aplicación móvil propuesta.',
  ),
)

// ─────────────────────────── CAPÍTULO III ───────────────────────────
add(
  h1('CAPÍTULO III'),
  h1('PROPUESTA DE SOLUCIÓN Y DESARROLLO DEL SISTEMA', false),

  h2('3.1. ESPECIFICACIÓN DE REQUERIMIENTOS DEL SISTEMA'),
  p(
    'A partir del diagnóstico operativo efectuado en la tienda “DNC” y de las entrevistas realizadas al propietario y al personal de mostrador, se definieron los requerimientos funcionales y no funcionales que rigen la aplicación móvil.',
  ),
  h3('3.1.1. Requerimientos funcionales (RF)'),
  tabla(
    [
      ['Código', 'Módulo', 'Descripción del requerimiento'],
      [
        'RF-01',
        'Seguridad y acceso',
        'El sistema debe autenticar a los usuarios con credenciales almacenadas mediante cifrado unidireccional y diferenciar los permisos de los roles ADMIN, VENDEDOR y CLIENTE, restringiendo las rutas y los menús según el rol.',
      ],
      [
        'RF-02',
        'Catálogo de pantallas',
        'El sistema debe permitir registrar, editar, consultar y dar de baja pantallas especificando marca, modelo, categoría (OLED, Incell, LCD/TFT), calidad, color, presencia de marco, código único, fotografía y precio de venta, con búsqueda y filtros combinados.',
      ],
      [
        'RF-03',
        'Control de inventario',
        'El sistema debe mantener el stock de cada pantalla en el almacén de la sucursal Sucre, actualizarlo de forma automática al registrar ventas y compras, y señalar las existencias agotadas o próximas a agotarse.',
      ],
      [
        'RF-04',
        'Gestión de ventas',
        'El sistema debe permitir armar un carrito con una o varias pantallas, registrar los datos del cliente, calcular subtotales y total, admitir los métodos de pago efectivo, transferencia bancaria y QR/Yape, y descontar el stock en la misma operación.',
      ],
      [
        'RF-05',
        'Comprobante de venta',
        'El sistema debe generar la nota de venta con número, fecha, datos del cliente y detalle de los productos, y permitir su impresión desde el navegador o desde el APK mediante el diálogo nativo de Android, con opción de guardar en PDF.',
      ],
      [
        'RF-06',
        'Compras y reposición',
        'El sistema debe registrar las compras a proveedores con el detalle de costo por producto, actualizar el stock y conservar la fecha de ingreso de la mercadería.',
      ],
      [
        'RF-07',
        'Catálogo maestro',
        'El sistema debe permitir administrar las marcas, modelos, calidades, categorías, proveedores y almacenes que alimentan el catálogo de pantallas, evitando duplicados y datos inconsistentes.',
      ],
      [
        'RF-08',
        'Usuarios',
        'El sistema debe permitir dar de alta, editar y dar de baja lógica a los usuarios, asignarles un rol y un almacén, y conservar el historial de las ventas y compras que registraron.',
      ],
    ],
    [1100, 1800, 5887],
  ),
  h3('3.1.2. Requerimientos no funcionales (RNF)'),
  bullet(
    'RNF-01 (Usabilidad móvil): la interfaz desarrollada en Vue.js debe aplicar un diseño responsivo Mobile-First, optimizado para pantallas táctiles de teléfonos y tablets, de modo que una venta completa se registre en pocas interacciones y las tablas de administración se adapten sin romper la página.',
  ),
  bullet(
    'RNF-02 (Rendimiento): el tiempo de respuesta de las consultas a la API REST en NestJS no debe superar los 2 segundos en la red local de la tienda, incluso con el catálogo completo cargado.',
  ),
  bullet(
    'RNF-03 (Integridad y concurrencia): la base de datos en PostgreSQL debe garantizar transacciones ACID, de manera que el registro de una venta, su detalle y el descuento de stock se confirmen como una sola operación y no existan descuadres cuando dos vendedores registren operaciones simultáneas.',
  ),
  bullet(
    'RNF-04 (Seguridad): las contraseñas deben almacenarse mediante algoritmos de hash con sal, las rutas de la API deben protegerse con tokens JWT con expiración y las credenciales de firma del APK no deben formar parte del código fuente ni del repositorio.',
  ),
  bullet(
    'RNF-05 (Portabilidad y compatibilidad): la aplicación debe instalarse en dispositivos Android 7.0 o superior (API 24) y funcionar en teléfonos y tablets, en orientación vertical y horizontal, sin perder la sesión ni el carrito al girar el equipo.',
  ),

  h2('3.2. DISEÑO ARQUITECTÓNICO Y BASE DE DATOS RELACIONAL'),
  p('El sistema implementa una arquitectura cliente-servidor desacoplada, estructurada en tres niveles lógicos:'),
  bullet(
    '**Capa de presentación (frontend móvil):** desarrollada con Vue.js 3, Vite y TypeScript, empaquetada con Capacitor como aplicación Android. Es la encargada de la interacción táctil, del catálogo con filtros, del carrito de ventas y del consumo de los servicios web.',
  ),
  bullet(
    '**Capa de lógica de negocio (API REST):** construida sobre NestJS y organizada en módulos independientes (autenticación, usuarios, pantallas, marcas, modelos, calidades, categorías, almacenes, inventario, ventas, compras y proveedores), que validan las reglas comerciales, controlan los permisos por rol y actualizan el stock.',
  ),
  bullet(
    '**Capa de persistencia de datos:** gestionada en PostgreSQL mediante TypeORM y administrada gráficamente desde DBeaver, estructurada en tablas normalizadas: almacenes, calidades, categorías, marcas, modelos, pantallas, proveedores, usuarios, inventario_almacen, ventas, detalle_venta, compras y detalle_compra.',
  ),
  hueco('Insertar la Ilustración 7 (diagrama de casos de uso). Ver descripción en el anexo.'),
  caption('Ilustración 7 – Diagrama de casos de uso principales de la aplicación móvil de la tienda “DNC”'),
  p(
    'La base de datos se diseñó con claves primarias autoincrementales, claves foráneas con integridad referencial y borrado lógico mediante una columna de fecha de eliminación, de modo que la baja de un producto o de un usuario no destruye el historial de ventas. La tabla pantallas concentra los atributos que el vendedor necesita consultar en mostrador (marca y modelo a través de las claves foráneas, categoría, calidad, color, presencia de marco, código, fotografía y precio), mientras que inventario_almacen relaciona cada pantalla con el almacén y su cantidad disponible, y detalle_venta y detalle_compra guardan el precio o costo unitario histórico de cada operación.',
  ),
  p(
    'En cuanto al despliegue, la API y la base de datos se ejecutan en la computadora de la tienda —la base de datos dentro de un contenedor Docker y la API como servicio de Node.js en el puerto 3000—, mientras que los dispositivos móviles se conectan por la red Wi-Fi local. Para que la puesta en marcha no dependa de conocimientos técnicos, el entorno se levanta con un único comando que verifica la base de datos, inicia la API, detecta la dirección IP del equipo, actualiza la dirección del servidor en la configuración del frontend y recompila el APK.',
  ),
  hueco('Insertar la Ilustración 8 (esquema de despliegue y arranque automatizado). Ver descripción en el anexo.'),
  caption('Ilustración 8 – Esquema de despliegue del sistema y arranque automatizado en la red local de la tienda'),

  h2('3.3. INTERFACES DEL PROTOTIPO FUNCIONAL'),
  p(
    'Siguiendo las fases de la Metodología de Prototipado, se construyeron y validaron junto al propietario de la tienda “DNC” las pantallas operativas principales de la aplicación móvil:',
  ),
  bullet(
    '**Acceso y registro:** pantalla de inicio de sesión con validación de credenciales contra la API y formulario de registro de nuevos usuarios con rol de cliente. La sesión se conserva mediante un token y se cierra con la opción de salir.',
  ),
  bullet(
    '**Portada y catálogo digital:** tablero de inicio con la lista de pantallas organizada en tarjetas, búsqueda por texto y filtros por marca, calidad, categoría y presencia de marco, con paginación. Cada tarjeta muestra la fotografía, la descripción, el precio y el stock disponible, e indica de forma visual cuándo la pantalla está agotada.',
  ),
  bullet(
    '**Carrito y cobro:** panel lateral con las pantallas seleccionadas, control de cantidades, subtotales y total calculados por el sistema, selección del cliente y del método de pago (efectivo, transferencia bancaria o QR/Yape), y confirmación de la venta con descuento automático del stock.',
  ),
  bullet(
    '**Ventas y comprobante:** listado de las ventas registradas con fecha, cliente, forma de pago, total y acceso al detalle; desde allí se abre la factura en formato imprimible, que en el APK utiliza el diálogo nativo de impresión de Android.',
  ),
  bullet(
    '**Inventario, compras y catálogo maestro:** consulta del stock por pantalla, registro de compras a proveedores con su detalle de costo y formularios de alta y edición de pantallas, marcas, modelos, calidades, categorías, proveedores y usuarios.',
  ),
  hueco('Insertar la Ilustración 9 (capturas de las interfaces). Ver descripción en el anexo.'),
  caption('Ilustración 9 – Interfaces principales de la aplicación móvil: acceso, catálogo con filtros y registro de ventas en la tienda “DNC”'),

  h2('3.4. PRUEBAS DE FUNCIONAMIENTO Y VALIDACIÓN EXPERIMENTAL'),
  p(
    'Durante la cuarta fase del Modelo de Prototipado se ejecutó una simulación experimental controlada con una muestra representativa del inventario real de pantallas de la tienda “DNC” y con movimientos de venta y compra de prueba. Los resultados comparativos frente al método manual anterior se resumen a continuación:',
  ),
  tabla(
    [
      ['Indicador operativo', 'Proceso manual anterior', 'Con la aplicación móvil', 'Resultado obtenido'],
      [
        'Tiempo de búsqueda de una pantalla',
        '8 a 12 minutos recorriendo la estantería',
        '5 a 10 segundos con los filtros del catálogo',
        'Reducción superior al 95 % del tiempo',
      ],
      [
        'Cálculo de subtotales, total y cambio',
        'Mental o con calculadora básica; ≈ 10 % de error',
        'Automático, a partir del precio registrado',
        'Eliminación del error aritmético',
      ],
      [
        'Verificación de compatibilidad y marco',
        'Memoria del vendedor',
        'Ficha del producto con modelo, calidad y marco',
        'Consulta inmediata y verificable',
      ],
      [
        'Control de existencias',
        'Conteo y anotación en cuaderno',
        'Descuento por venta y aumento por compra',
        'Stock actualizado en cada operación',
      ],
      [
        'Emisión del comprobante de venta',
        'Nota manuscrita en talonario',
        'Factura generada, imprimible o en PDF',
        'Emisión en segundos y sin transcripción',
      ],
      [
        'Registro de reposiciones',
        'Observación visual de los estantes',
        'Compra registrada con costo y fecha',
        'Trazabilidad del ingreso de mercadería',
      ],
    ],
    [2100, 2200, 2300, 2187],
  ),
  p('De forma complementaria se verificaron los siguientes aspectos técnicos del prototipo:'),
  bullet(
    'Compilación del frontend (`npm run build`) y sincronización con el proyecto Android sin errores de TypeScript ni advertencias bloqueantes.',
  ),
  bullet(
    'Ejecución de un flujo completo de pruebas sobre la API: autenticación, consulta del catálogo, registro de una venta con descuento de stock y registro de una compra con aumento de stock, comprobando que los totales coincidan con los cálculos esperados.',
  ),
  bullet(
    'Verificación de la firma digital del paquete instalable con la herramienta `apksigner`, confirmando que el APK se genera firmado y que el proceso falla de forma controlada si las credenciales de firma no están disponibles, en lugar de producir un paquete sin firmar.',
  ),
  bullet(
    'Prueba del arranque automatizado del entorno, incluyendo el caso en que la base de datos y la API están detenidas: el comando las inicia, obtiene la dirección IP del equipo, actualiza la configuración del frontend y reconstruye el APK sin intervención manual.',
  ),
  p(
    'Como alcance de esta etapa debe señalarse que la validación se realizó en la red local de la tienda, con una sola sucursal y un único almacén, y que el módulo de garantías y el etiquetado con códigos QR quedan planteados como trabajo futuro en las recomendaciones.',
  ),
)

// ─────────────────────────── CAPÍTULO IV ───────────────────────────
add(
  h1('CAPÍTULO IV'),
  h1('CONCLUSIONES Y RECOMENDACIONES', false),
  h2('4.1. CONCLUSIONES'),
  p('En correspondencia con los objetivos planteados al inicio de la presente monografía, se establecen las siguientes conclusiones:'),
  bullet(
    '**Sobre el diagnóstico operativo:** se identificaron las principales deficiencias del modelo de gestión manual de la tienda “DNC”, comprobando que el registro en cuadernos (90 % de las operaciones), las demoras de 8 a 12 minutos en la búsqueda de repuestos y la ausencia de un catálogo único de pantallas constituían las causas directas de la pérdida del 15 % de las ventas potenciales y del 10 % de errores de cobro.',
  ),
  bullet(
    '**Sobre el diseño del sistema:** el modelado de una base de datos relacional normalizada en PostgreSQL, administrada mediante DBeaver, permitió estructurar de manera íntegra las relaciones entre pantallas, modelos, marcas, calidades, categorías, existencias, ventas y compras, eliminando la dispersión y la duplicidad de información.',
  ),
  bullet(
    '**Sobre el desarrollo del prototipo:** la integración de una interfaz móvil responsiva en Vue.js con una API RESTful modular en NestJS y el empaquetado del frontend como aplicación Android mediante Capacitor demostró ser una solución eficiente, ligera y adaptable al entorno cotidiano de trabajo en mostrador y almacén, sin requerir hardware adicional.',
  ),
  bullet(
    '**Sobre la automatización de la puesta en marcha:** la consolidación del arranque de la base de datos, la API y la compilación del APK en un único comando redujo la operación de despliegue a una tarea repetible, eliminando los errores de configuración manual de direcciones y credenciales.',
  ),
  bullet(
    '**Sobre la validación experimental:** las pruebas funcionales realizadas con datos reales de la tienda confirmaron la precisión de los cálculos automáticos, la actualización del stock en cada operación y la reducción de los tiempos de búsqueda a escasos segundos, además de verificar la instalación del paquete firmado antes de su implantación definitiva.',
  ),

  h2('4.2. RECOMENDACIONES'),
  p('Para asegurar la sostenibilidad, la seguridad y el aprovechamiento óptimo de la aplicación móvil en la tienda “DNC”, se formulan las siguientes recomendaciones:'),
  num(
    1,
    '**Etiquetado progresivo con códigos QR:** implementar la impresión y adhesión de etiquetas QR en las cajas y estanterías de las pantallas que ingresen por importación, de modo que el inventario físico coincida permanentemente con el inventario digital y la búsqueda en almacén se resuelva con una lectura.',
  ),
  num(
    2,
    '**Política de copias de seguridad:** configurar respaldos periódicos de la base de datos PostgreSQL en un almacenamiento externo o en la nube para salvaguardar el historial de ventas, usuarios y compras, y verificar la restauración al menos una vez por trimestre.',
  ),
  num(
    3,
    '**Seguridad de la información:** mantener las credenciales de firma del APK y las contraseñas de la base de datos fuera del repositorio de código, renovar el token de sesión con una expiración adecuada a la jornada laboral y migrar la comunicación a HTTPS cuando la API se exponga fuera de la red local.',
  ),
  num(
    4,
    '**Capacitación del personal:** brindar una inducción práctica breve a los vendedores y al encargado de almacén sobre el registro de ventas, la consulta de stock y la impresión de comprobantes, dejando por escrito el procedimiento para las altas de productos y compras.',
  ),
  num(
    5,
    '**Escalabilidad futura:** proyectar en una siguiente etapa la incorporación del registro de garantías vinculado a la venta original, los reportes de rotación e ingresos por período, la administración de una segunda sucursal y la facturación electrónica en línea.',
  ),
)

// ─────────────────────────── REFERENCIAS ───────────────────────────
add(
  h1('REFERENCIAS'),
  p('Beck, K., Beedle, M., van Bennekum, A., Cockburn, A., Cunningham, W., Fowler, M., & Grenning, J. (2001). *Manifiesto por el desarrollo ágil de software.*', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Capacitor Team. (2026). *Capacitor: Cross-platform apps with web technology. Documentación oficial.* Ionic.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Chacon, S., & Straub, B. (2014). *Pro Git.* Apress.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Crockford, D. (2006). *The application/json Media Type for JavaScript Object Notation (JSON). RFC 4627.* Internet Engineering Task Force (IETF).', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('DBeaver Corporation. (2026). *DBeaver Community: Universal Database Tool Documentation.* DBeaver Corp.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Elmasri, R., & Navathe, S. (2010). *Fundamentos de sistemas de bases de datos.* Pearson Educación.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Farfán, V. (2020). *Aplicación móvil basada en plataforma Android para el proceso de control de inventario integrado con código QR.* Universidad César Vallejo.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Kendall, K., & Kendall, J. (2011). *Análisis y diseño de sistemas.* Pearson Educación.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Laudon, K., & Laudon, J. (2021). *Sistemas de información gerencial.* Pearson Educación.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Microsoft Corporation. (2026). *TypeScript: JavaScript with syntax for types.* Microsoft.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Microsoft Corporation. (2026). *Visual Studio Code: Documentation and user guide.* Microsoft.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Mozilla Developer Network. (2026). *JavaScript: Guía y referencia de desarrollo web.* Mozilla Foundation.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Mysliwiec, K. (2026). *NestJS: A progressive Node.js framework.* NestJS.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('OpenStax. (1999). *Principios de marketing.* Rice University.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('OpenStax. (2026). *Principios de administración de operaciones e inventarios.* Rice University.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Organización Internacional de Normalización. (2011). *Ingeniería de sistemas y software – Norma ISO/IEC 25010:2011.*', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Patty, Q. (2020). *Aplicación móvil de control de inventarios mediante código QR.* Universidad Pública de El Alto.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('PostgreSQL Global Development Group. (2026). *PostgreSQL 16 Documentation.* The PostgreSQL Global Development Group.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Pressman, R. (2010). *Ingeniería del software: un enfoque práctico.* McGraw-Hill Interamericana.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Quispe, J. (2026). *Análisis de las causas administrativas, logísticas y de inventarios.* Sistema de Bibliotecas USFX.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Salesforce. (2023). *Guía de gestión comercial y control de ventas.* Salesforce.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Schwaber, K., & Sutherland, J. (2020). *La Guía de Scrum: Las reglas del juego.*', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Sommerville, I. (2011). *Ingeniería de software.* Pearson Educación.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Vite Contributors. (2026). *Vite: Next generation frontend tooling.* Vite.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
  p('Vue.js Core Team. (2026). *Vue.js: The progressive JavaScript framework.* Vue.js.', { sangriaIzq: 709, sangriaFrancesa: 709, jc: 'left' }),
)

// ─────────────────────────── ANEXO ───────────────────────────
add(
  h1('ANEXO – DESCRIPCIÓN DE LAS ILUSTRACIONES'),
  p(
    'Las ilustraciones no se incluyen en este archivo para que puedan insertarse con el formato definitivo del documento. A continuación se describe qué debe mostrar cada una.',
  ),
  p('**Ilustración 1 – Diagrama de Ishikawa (causa-efecto).** Espina central horizontal con el efecto: “Errores y demoras en la gestión de ventas e inventario de la tienda DNC”. Seis espinas: Método (registro manual en cuadernos, precios sin lista única), Mano de obra (dependencia del conocimiento del vendedor, personal sin inducción), Material (etiquetas escritas a mano, pantallas sin código visible), Herramienta (sin sistema informático, solo calculadora básica), Medición (sin reportes de rotación ni control de ingresos) y Entorno (mostrador con alta demanda, estantería sin ubicación codificada). Formato apaisado, texto legible en una sola página.', { despues: 160 }),
  p('**Ilustración 2 – Esquema iterativo del Modelo de Prototipado.** Cuatro recuadros en ciclo (Recopilación de requisitos → Diseño y prototipos visuales → Desarrollo de módulos funcionales → Simulación y validación) con flechas que los unen y una flecha de retorno desde la validación hacia el diseño, rotulada “retroalimentación del propietario”. Debajo de cada recuadro, una línea con el entregable de esa fase (documento de requerimientos, wireframes y esquema de la base de datos, aplicación y APK, informe de pruebas).', { despues: 160 }),
  p('**Ilustración 3 – Arquitectura cliente-servidor en tres capas.** Tres bloques verticales en cascada: Presentación (teléfono o tablet con la app Vue.js empaquetada con Capacitor), Lógica de negocio (API REST NestJS con módulos y control de roles por JWT) y Persistencia (PostgreSQL con las tablas del sistema). Flechas bidireccionales rotuladas “HTTP/JSON + JWT” entre las dos primeras y “TypeORM” entre la segunda y la tercera.', { despues: 160 }),
  p('**Ilustración 4 – Diagrama entidad-relación.** Captura del diagrama generado en DBeaver con las trece tablas (almacenes, calidades, categorías, marcas, modelos, pantallas, proveedores, usuarios, inventario_almacen, ventas, detalle_venta, compras, detalle_compra), sus claves primarias y foráneas y las cardinalidades uno a muchos. Debe leerse el nombre de cada tabla y de cada clave; si la captura queda muy pequeña, dividirla en dos hojas: catálogo (marcas, modelos, pantallas, calidades, categorías) y movimientos (usuarios, ventas, detalle_venta, compras, detalle_compra, inventario_almacen).', { despues: 160 }),
  p('**Ilustración 5 – Organigrama funcional.** Recuadro superior “Propietario / Gerencia General” con funciones (importaciones, precios y márgenes, supervisión financiera). Debajo y conectado con línea vertical, “Encargado de ventas y almacén” con funciones (recepción y ubicación, atención y cobro, registro de salidas y reclamos). Al costado, un recuadro punteado con los roles del sistema: ADMIN, VENDEDOR y CLIENTE.', { despues: 160 }),
  p('**Ilustración 6 – Diagrama de flujo del proceso actual de venta.** Diagrama de carriles con tres actores: Cliente, Vendedor y Almacén. Secuencia: solicita pantalla → consulta en cuaderno → va al almacén y busca la caja (recuadro con “8 a 12 minutos”) → verifica visualmente si tiene marco → calcula el precio con calculadora → emite nota de venta en papel → entrega el producto. Marcar en rojo los dos puntos de demora y el punto de error de cálculo.', { despues: 160 }),
  p('**Ilustración 7 – Diagrama de casos de uso.** Actores: ADMIN, VENDEDOR y CLIENTE. Casos de uso dentro del límite del sistema: iniciar sesión, consultar catálogo, filtrar por marca/modelo/calidad/marco, agregar al carrito, registrar venta, cobrar (efectivo, transferencia, QR/Yape), emitir e imprimir factura, consultar inventario, registrar compra, administrar catálogo maestro y administrar usuarios. Conectar cada actor solo con los casos que su rol permite.', { despues: 160 }),
  p('**Ilustración 8 – Esquema de despliegue y arranque automatizado.** Recuadro de la computadora de la tienda con Docker (contenedor PostgreSQL en el puerto 5433), el servicio NestJS en el puerto 3000 y DBeaver para administración; una nube de red Wi-Fi rotulada “red local” y, a su derecha, los dispositivos Android (teléfono y tablet) con el APK instalado. Al pie, una franja con los pasos que ejecuta el script: verificar Docker → iniciar la API → detectar la IP → actualizar la configuración → compilar y firmar el APK → instalar.', { despues: 160 }),
  p('**Ilustración 9 – Interfaces principales de la aplicación.** Composición de tres o cuatro capturas del APK en un teléfono, con marco de dispositivo: (a) inicio de sesión, (b) portada con el catálogo en tarjetas y los filtros visibles, (c) carrito lateral con subtotales y total, y (d) factura generada o listado de ventas. Usar la misma resolución en todas y rotular cada captura con una letra (a, b, c, d) para poder referenciarlas en el texto.', { despues: 160 }),
)

// ─────────────────────────── ENSAMBLADO ───────────────────────────
const sectPr =
  '<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1418" w:right="1418" w:bottom="1418" w:left="1701" w:header="709" w:footer="709" w:gutter="0"/><w:cols w:space="708"/><w:docGrid w:linePitch="360"/></w:sectPr>'

const documentXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<w:body>${cuerpo.join('')}${sectPr}</w:body></w:document>`

const stylesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
<w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman" w:eastAsia="Times New Roman" w:cs="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/><w:lang w:val="es-BO"/></w:rPr></w:rPrDefault>
<w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="360" w:lineRule="auto"/><w:jc w:val="both"/></w:pPr></w:pPrDefault></w:docDefaults>
<w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="both"/></w:pPr></w:style>
<w:style w:type="paragraph" w:styleId="Titulo1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="center"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:caps/><w:sz w:val="28"/><w:szCs w:val="28"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Titulo2"><w:name w:val="heading 2"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="left"/><w:outlineLvl w:val="1"/></w:pPr><w:rPr><w:b/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Titulo3"><w:name w:val="heading 3"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:jc w:val="left"/><w:outlineLvl w:val="2"/></w:pPr><w:rPr><w:b/><w:i/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr></w:style>
<w:style w:type="paragraph" w:styleId="Caption"><w:name w:val="caption"/><w:basedOn w:val="Normal"/><w:qFormat/><w:pPr><w:jc w:val="center"/></w:pPr><w:rPr><w:i/><w:sz w:val="20"/></w:rPr></w:style>
</w:styles>`

const contentTypes = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`

const relsRoot = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`

const relsDoc = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`

writeFileSync(join(OUT, '[Content_Types].xml'), contentTypes)
writeFileSync(join(OUT, '_rels', '.rels'), relsRoot)
writeFileSync(join(OUT, 'word', 'document.xml'), documentXml)
writeFileSync(join(OUT, 'word', 'styles.xml'), stylesXml)
writeFileSync(join(OUT, 'word', '_rels', 'document.xml.rels'), relsDoc)

console.log('document.xml chars:', documentXml.length)
console.log('parrafos:', (documentXml.match(/<w:p>/g) || []).length)
console.log('tablas:', (documentXml.match(/<w:tbl>/g) || []).length)
