/* Little Apple Easton in English or Spanish.
   The pages are written in English. When Spanish is chosen, this swaps every piece of text a person sees or hears
   (text, placeholders, alt text, labels) for its Spanish, as each screen appears. Names of businesses, artists and
   events from outside calendars stay as they are. The choice is remembered on the phone; the first visit follows the
   phone's language. Spanish written for Easton's Puerto Rican and Dominican neighbors, in a friendly "tú". */
(function () {
  'use strict';
  let lang = 'en';
  try {
    const saved = localStorage.getItem('confluence-lang');
    lang = saved === 'es' || saved === 'en' ? saved : ((navigator.languages && navigator.languages[0]) || navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en';
  } catch (e) {}
  document.documentElement.lang = lang;

  /* ---------- the dictionary: English as written in the app -> Spanish ---------- */
  const ES = {
    // top bar, tabs, welcome
    'GET LISTED': 'ANÚNCIATE', 'MY PLAN': 'MI PLAN', 'Today': 'Hoy', 'Events': 'Eventos', 'Map': 'Mapa', 'Town': 'Ciudad', 'Day/Night': 'Día/Noche',
    'TODAY': 'HOY', 'EVENTS': 'EVENTOS', 'MAP': 'MAPA', 'TOWN': 'CIUDAD', 'DAY/NIGHT': 'DÍA/NOCHE', 'Sections': 'Secciones',
    'All the good stuff… in one bite.': 'Todo lo bueno… en un solo bocado.', 'Downtown Easton, PA': 'Centro de Easton, PA', 'Come on in': 'Pasa adelante',
    'EVENTS · PLACES · CREATIVES · ARTISTS · YOU': 'EVENTOS · LUGARES · CREATIVOS · ARTISTAS · TÚ',
    'Welcome to Little Apple Easton': 'Bienvenido a Little Apple Easton', 'Lighting up Easton…': 'Encendiendo Easton…',
    "We couldn't load Easton just now. Check your connection and try again.": 'No pudimos cargar Easton ahora mismo. Revisa tu conexión y vuelve a intentarlo.',
    'Presented by': 'Presentado por', 'your name here?': '¿tu nombre aquí?', 'Close': 'Cerrar', 'Done': 'Listo',
    // sky and weather
    'Dawn': 'Amanecer', 'Daylight': 'De día', 'Golden hour': 'Hora dorada', 'Blue hour': 'Hora azul', 'Night': 'De noche',
    'Sky and weather over Easton': 'El cielo y el tiempo en Easton', 'Weather from the': 'El tiempo, del', 'National Weather Service': 'Servicio Nacional de Meteorología',
    'Sunny': 'Soleado', 'Mostly Sunny': 'Mayormente soleado', 'Partly Sunny': 'Parcialmente soleado', 'Clear': 'Despejado', 'Mostly Clear': 'Mayormente despejado',
    'Partly Cloudy': 'Parcialmente nublado', 'Mostly Cloudy': 'Mayormente nublado', 'Cloudy': 'Nublado', 'Overcast': 'Cubierto', 'Fog': 'Neblina', 'Patchy Fog': 'Neblina dispersa', 'Areas Of Fog': 'Neblina en algunas zonas',
    'Rain': 'Lluvia', 'Light Rain': 'Lluvia ligera', 'Heavy Rain': 'Lluvia fuerte', 'Rain Showers': 'Aguaceros', 'Chance Rain Showers': 'Posibles aguaceros', 'Slight Chance Rain Showers': 'Poca probabilidad de aguaceros',
    'Rain Showers Likely': 'Aguaceros probables', 'Drizzle': 'Llovizna', 'Snow': 'Nieve', 'Light Snow': 'Nieve ligera', 'Snow Showers': 'Nevadas', 'Chance Snow Showers': 'Posibles nevadas',
    'Snow Showers Likely': 'Nevadas probables', 'Rain And Snow': 'Lluvia y nieve', 'Freezing Rain': 'Lluvia helada', 'Sleet': 'Aguanieve', 'Thunderstorms': 'Tormentas eléctricas',
    'Showers And Thunderstorms': 'Aguaceros y tormentas', 'Chance Showers And Thunderstorms': 'Posibles aguaceros y tormentas', 'Windy': 'Ventoso', 'Breezy': 'Con brisa', 'Haze': 'Bruma', 'Smoke': 'Humo',
    // the rivers
    'The rivers': 'Los ríos', 'where they meet, right now': 'donde se juntan, ahora mismo', 'The rivers right now': 'Los ríos ahora mismo',
    'at Easton': 'en Easton', 'at Glendon': 'en Glendon', 'ft': 'pies', 'rising': 'subiendo', 'falling': 'bajando', 'steady': 'estable',
    'Near flood stage': 'Cerca del nivel de inundación', 'Minor flooding': 'Inundación menor', 'Moderate flooding': 'Inundación moderada', 'Major flooding': 'Inundación mayor',
    'Live from the river gauges, via': 'En vivo desde los medidores del río, vía', 'and the USGS. The line is the last two days.': 'y el USGS. La línea muestra los últimos dos días.',
    'The level over the last two days': 'El nivel en los últimos dos días',
    // Christmas season and takeovers
    'Christmas in Easton': 'Navidad en Easton', 'Headliner': 'Destacado', 'FREE': 'GRATIS', 'Free': 'Gratis', 'Holiday vendors': 'Vendedores navideños',
    'Dozens of local vendors in huts around the Circle (Centre Square), a new artist market, live music, Santa, firepits in the Winter Garden and Sunday movie matinees. Free to wander.':
      'Decenas de vendedores locales en casetas alrededor del Círculo (Centre Square), un mercado nuevo de artistas, música en vivo, Santa Claus, fogatas en el Winter Garden y películas los domingos por la tarde. Entrada libre para pasear.',
    'The holiday market around the Circle: local vendors in wooden huts, an artist market, live music, Santa and firepits in the Winter Garden. Free to wander.':
      'El mercado navideño alrededor del Círculo: vendedores locales en casetas de madera, un mercado de artistas, música en vivo, Santa Claus y fogatas en el Winter Garden. Entrada libre para pasear.',
    "Easton's been doing this since 1752: the country's oldest continuous open-air market. Come early for the best pick.":
      'Easton lo hace desde 1752: es el mercado al aire libre más antiguo del país que nunca ha parado. Llega temprano para escoger lo mejor.',
    'The midweek market on the Circle, June through September. A good way to end a workday.': 'El mercado de mitad de semana en el Círculo, de junio a septiembre. Una buena manera de terminar el día de trabajo.',
    'Takeover': 'Promoción', 'Trade': 'Intercambio', "This week's takeover": 'La promoción de esta semana', 'Paid spots': 'Espacios pagados',
    'Featured artist': 'Artista destacado', 'Woman behind the madness': 'La mujer detrás de la locura', 'Get your art listed!': '¡Pon tu arte en la app!', 'Four quarters, tiny art': 'Cuatro monedas, arte chiquito', 'Featured business': 'Negocio destacado', 'Someone you should know': 'Alguien que debes conocer', 'SOMEONE YOU SHOULD KNOW': 'ALGUIEN QUE DEBES CONOCER',
    'Where this app was made, one table at a time.': 'Donde se hizo esta app, una mesa a la vez.',
    'Dark Martha Stewart draws the town': 'Dark Martha Stewart dibuja la ciudad',
    'We\'re just getting started, so you\'ll see a few': 'Apenas estamos empezando, así que verás algunos anuncios de',
    'Example': 'Ejemplo', 'Example artist': 'Artista de ejemplo', 'Example event': 'Evento de ejemplo', 'Example listing': 'Anuncio de ejemplo', 'Example plan': 'Plan de ejemplo',
    'listings while the real ones come in. Run a business, make things or put on events?': 'mientras llegan los de verdad. ¿Tienes un negocio, creas cosas u organizas eventos?',
    'Get on the map, free': 'Ponte en el mapa, gratis',
    // greetings and the board
    'Still up, Easton?': '¿Todavía despierto, Easton?', 'Morning, Easton.': 'Buenos días, Easton.', 'Afternoon, Easton.': 'Buenas tardes, Easton.', 'Evening, Easton.': 'Buenas noches, Easton.',
    "Here's what's on downtown": 'Esto es lo que hay en el centro', 'Your plan': 'Tu plan', 'ON TODAY': 'HOY', 'COMING UP': 'PRÓXIMAMENTE',
    'Quiet week on the calendar so far. Wander anyway; downtown has a way of surprising you.': 'Semana tranquila en el calendario por ahora. Sal a caminar igual; el centro siempre sorprende.',
    'See everything →': 'Ver todo →', 'Make a day of it': 'Haz un día completo', 'See all': 'Ver todos', 'Open right now': 'Abierto ahora mismo', 'Around town': 'Por la ciudad',
    'Want the app for a week?': '¿Quieres la app para ti una semana?', 'Take it over': 'Tómala', 'Privacy, in plain words': 'Privacidad, en palabras claras',
    'made in Easton by Dark Martha Stewart': 'hecho en Easton por Dark Martha Stewart', 'All day': 'Todo el día', 'OPEN': 'ABIERTO', 'CLOSED': 'CERRADO', 'Closed': 'Cerrado',
    'Closed for the day': 'Cerrado por hoy', 'Closed today': 'Cerrado hoy',
    // guides
    'For two': 'Para dos', 'Ages 3–10': 'De 3 a 10 años', 'All ages': 'Todas las edades', 'Anyone': 'Cualquiera', 'Grown-ups': 'Adultos', 'Groups': 'Grupos',
    'Date night': 'Noche de cita', "Kids' day": 'Día de niños', 'Family in from out of town': 'Familia de visita', 'Rainy afternoon': 'Tarde de lluvia', 'Art walk': 'Paseo de arte', 'Night out with friends': 'Noche con amigos',
    'A drink, dinner, a show and a nightcap, all within a few blocks.': 'Un trago, la cena, un show y el último trago, todo a pocas cuadras.',
    'A drink to start.': 'Un trago para empezar.', 'Dinner. Booking ahead is a good idea on weekends.': 'La cena. Los fines de semana conviene reservar.',
    "See what's on at the State Theatre.": 'Mira qué hay en el State Theatre.', 'One more before home.': 'Uno más antes de volver a casa.',
    'Breakfast treats, color, lunch, a run by the rivers and ice cream to finish.': 'Dulces para el desayuno, colores, almuerzo, una corrida junto a los ríos y helado para terminar.',
    'Breakfast treats.': 'Dulces para el desayuno.', 'Plan on a couple of hours.': 'Calcula un par de horas.', 'Lunch. Everyone picks a different counter.': 'Almuerzo. Cada quien escoge un mostrador distinto.',
    'Watch two rivers meet, and let them run.': 'Mira cómo se juntan dos ríos, y déjalos correr.', 'Ice cream to finish.': 'Helado para terminar.',
    'Show them the market, the history and the rivers, then feed everybody.': 'Enséñales el mercado, la historia y los ríos, y después dales de comer a todos.',
    'On a market Saturday, start here.': 'Si es sábado de mercado, empieza aquí.', "Easton's story, from the Forks to now.": 'La historia de Easton, desde las Forks hasta hoy.', 'Lunch.': 'Almuerzo.',
    'One of the oldest buildings in Northampton County.': 'Uno de los edificios más antiguos del condado de Northampton.', 'Walk across the Delaware and back.': 'Cruza el Delaware a pie, ida y vuelta.',
    'Short dashes between dry places, each with something good inside.': 'Carreritas cortas entre lugares secos, cada uno con algo bueno adentro.',
    'Lunch indoors.': 'Almuerzo bajo techo.', 'Books and coffee.': 'Libros y café.', 'Flip through the records.': 'Busca entre los discos.', 'Warm up.': 'Caliéntate.',
    'The creek trail, two galleries, then a drink.': 'El sendero del arroyo, dos galerías y después un trago.', 'The sculpture trail along the Bushkill Creek.': 'El sendero de esculturas a lo largo del Bushkill Creek.',
    'A gallery stop.': 'Una parada en una galería.', 'Another gallery, a few blocks over.': 'Otra galería, a pocas cuadras.', 'Talk it over.': 'Coméntalo todo.',
    'Pizza, a show and one more round.': 'Pizza, un show y una ronda más.', 'Pizza for the table.': 'Pizza para la mesa.', "Catch whatever's on.": 'Mira lo que haya.', 'One more round on the Circle.': 'Una ronda más en el Círculo.',
    "Day or night, Easton's yours": 'De día o de noche, Easton es tuyo',
    'Plans you can walk, from the first coffee to the last light on the river. Each one maps its own route.': 'Planes para hacer a pie, desde el primer café hasta la última luz sobre el río. Cada uno tiene su ruta en el mapa.',
    "While the sun's up": 'Mientras hay sol', 'After dark': 'Cuando oscurece', '← ALL PLANS': '← TODOS LOS PLANES', 'Show the route': 'Ver la ruta', 'Send as a postcard': 'Enviar como postal',
    'Make sure you say hi to Mancha!': '¡No te olvides de saludar a Mancha!', 'Mancha, drawn in chalk, holding a paintbrush in her mouth': 'Mancha, dibujada en tiza, con un pincel en la boca',
    'Night in Easton': 'Noche en Easton', 'Day in Easton': 'Día en Easton', 'NIGHT IN EASTON': 'NOCHE EN EASTON', 'DAY IN EASTON': 'DÍA EN EASTON',
    // events
    "What's on": 'Qué hay', 'The next two weeks, from the Circle down to the river': 'Las próximas dos semanas, del Círculo hasta el río', 'Filter events': 'Filtrar eventos', 'Coming up later': 'Más adelante', 'See': 'Ver', 'Our first sponsor': 'Nuestra primera patrocinadora', 'Thank you for helping keep Little Apple free for Easton.': 'Gracias por ayudar a que Little Apple siga gratis para Easton.', 'See her work': 'Ver su obra', 'Visit her website': 'Visita su sitio web', 'Where to see it': 'Dónde verla', 'The Easton Pocket Gallery': 'La Easton Pocket Gallery', 'Her art vending machine at the Easton Public Market: four quarters for a tiny original by an Easton artist.': 'Su máquina expendedora de arte en el Easton Public Market: cuatro monedas de 25 centavos por una pequeña obra original de un artista de Easton.', 'Website': 'Sitio web', 'Make a Polaroid in her frame': 'Haz una Polaroid en su marco', 'Art by': 'Arte de', 'Swipe for more. Tap one to see it big.': 'Desliza para ver más. Toca una para verla en grande.', 'The work': 'La obra', 'Next dates': 'Próximas fechas', 'One-time and special events after the next two weeks': 'Eventos únicos y especiales después de las próximas dos semanas', 'Show all': 'Ver todos',
    'All': 'Todo', 'Music': 'Música', 'Art': 'Arte', 'Family': 'Familia', 'Food': 'Comida',
    'Nothing like that on the calendar yet. Try another, or check back soon.': 'Todavía no hay nada así en el calendario. Prueba otro, o vuelve pronto.',
    'Events come in automatically from the calendars of': 'Los eventos llegan solos de los calendarios de', ', and': ', y', 'and': 'y',
    'Putting something on?': '¿Vas a organizar algo?', 'Add your event, free': 'Agrega tu evento, gratis',
    'When': 'Cuándo', 'Where': 'Dónde', 'Cost': 'Costo', 'More': 'Más', 'See details': 'Ver detalles', 'Add to my plan': 'Agregar a mi plan', 'Take off my plan': 'Quitar de mi plan', 'Saved': 'Guardado',
    'On the map': 'En el mapa', 'Make a Polaroid': 'Hacer una Polaroid', 'Make a Polaroid in their frame': 'Haz una Polaroid con su marco', 'Coming up here': 'Próximamente aquí',
    // places
    'Address': 'Dirección', 'Hours': 'Horario', 'Phone': 'Teléfono', 'Web': 'Web', 'Directions': 'Cómo llegar', 'Apple Maps': 'Apple Maps', 'Offers': 'Ofrece', 'Rates': 'Tarifas', 'Details': 'Detalles',
    'Restaurant': 'Restaurante', 'European taverna': 'Taberna europea', 'Shop': 'Tienda', 'Service': 'Servicio', 'Health & well-being': 'Salud y bienestar', 'Apparel & footwear': 'Ropa y calzado', 'Coffee': 'Café', 'Sweet treats': 'Dulces',
    'Specialty shop': 'Tienda especializada', 'Museum & attraction': 'Museo y atracción', 'Antiques & collectibles': 'Antigüedades y coleccionables', 'Education': 'Educación', 'Bar & nightlife': 'Bar y vida nocturna',
    'Personal care': 'Cuidado personal', 'Home services': 'Servicios para el hogar', 'Fitness & activities': 'Ejercicio y actividades', 'Distillery & makers': 'Destilería y productores', 'Bikes': 'Bicicletas', 'Florist': 'Floristería', 'Garden': 'Jardín', 'Park': 'Parque', 'Community': 'Comunidad', 'Auto': 'Autos', 'Pets': 'Mascotas', 'Gallery & studio': 'Galería y estudio', 'Lodging': 'Hospedaje', 'Realty': 'Bienes raíces', 'Bank': 'Banco', 'Public square': 'Plaza pública', 'Food hall': 'Mercado de comida',
    'Family attraction': 'Atracción familiar', 'Performing arts': 'Artes escénicas', 'History museum': 'Museo de historia', 'Library': 'Biblioteca', 'Riverfront park': 'Parque junto al río', 'Walkable bridge': 'Puente peatonal',
    'Trail with outdoor art': 'Sendero con arte al aire libre', 'Farmers’ market': 'Mercado de agricultores', "Kids' activity": 'Actividad para niños', 'Church': 'Iglesia',
    // directory
    'BUSINESSES': 'NEGOCIOS', 'MARKET': 'MERCADO', 'CREATIVES': 'CREATIVOS', 'SERVICES': 'SERVICIOS',
    'Search what you need, like nails or a DJ': 'Busca lo que necesitas, como uñas o un DJ', 'Hair & beauty': 'Pelo y belleza', 'Events & DJs': 'Eventos y DJs',
    'Web, social & legal': 'Web, redes y legal', 'Home & pets': 'Casa y mascotas', 'Wellness': 'Bienestar',
    'Independent pros who work around town: stylists, nail techs, cleaners, web designers, social media help, lawyers, DJs and more.': 'Profesionales independientes que trabajan por la ciudad: estilistas, manicuristas, limpieza, diseño web, redes sociales, abogados, DJs y más.',
    'Nobody listed here yet. Be the first.': 'Todavía no hay nadie aquí. Sé el primero.',
    'Do you cut hair, do nails, clean houses, build websites, run social media, practice law or spin records? List your service, free.': '¿Cortas pelo, haces uñas, limpias casas, haces páginas web, manejas redes sociales, ejerces la abogacía o pones música? Anuncia tu servicio, gratis.',
    'List your service': 'Anuncia tu servicio', 'List your service, free': 'Anuncia tu servicio, gratis',
    'Salons, barbers and shops with a storefront are under Businesses.': 'Los salones, barberías y tiendas con local están en Negocios.',
    'Works': 'Trabaja', 'Comes to you': 'Va a donde estés', 'Clients come to them': 'Los clientes van a su local', 'Online': 'En línea', 'In person and online': 'En persona y en línea',
    'Service pro': 'Profesional de servicios', 'What kind of service?': '¿Qué tipo de servicio?', 'Where do you work?': '¿Dónde trabajas?',
    'Your specialty': 'Tu especialidad', 'Curly cuts, wedding DJ, small-business websites…': 'Cortes para pelo rizado, DJ de bodas, páginas web para negocios…',
    'Cuts from $40 · Weddings from $800': 'Cortes desde $40 · Bodas desde $800',
    'Hair stylist': 'Estilista', 'Barber': 'Barbero', 'Nails': 'Uñas', 'Lashes, brows or makeup': 'Pestañas, cejas o maquillaje', 'Skin care or waxing': 'Cuidado de la piel o depilación',
    'Cleaning': 'Limpieza', 'Handyman or home repair': 'Mantenimiento o reparaciones', 'Pet care': 'Cuidado de mascotas', 'Web design': 'Diseño web',
    'Social media or marketing': 'Redes sociales o mercadeo', 'Graphic design': 'Diseño gráfico', 'Legal': 'Legal', 'Accounting or taxes': 'Contabilidad o impuestos',
    'DJ': 'DJ', 'Photo or video': 'Foto o video', 'Event planning or catering': 'Planificación de eventos o catering', 'Personal training or fitness': 'Entrenamiento personal o ejercicio',
    'Massage or wellness': 'Masajes o bienestar', 'Your service listing': 'Tu anuncio de servicio', 'Your name or business name': 'Tu nombre o el de tu negocio',
    'Where clients come to you': 'Dónde te visitan los clientes', 'Optional. Leave it blank if you travel to clients or work online.': 'Opcional. Déjalo en blanco si vas a donde el cliente o trabajas en línea.',
    'Tell people what you do in a sentence or two': 'Cuéntale a la gente lo que haces en una o dos oraciones', 'Add your photos, links and rates. It’s free.': 'Agrega tus fotos, enlaces y precios. Es gratis.', 'Businesses': 'Negocios', 'Creatives': 'Creativos', 'Directory section': 'Sección del directorio',
    'Food & drink': 'Comida y bebida', 'Shops': 'Tiendas', 'Services': 'Servicios', 'Landmarks': 'Lugares de interés', 'Open now': 'Abierto ahora', 'Creative': 'Creativos', 'Outdoors': 'Aire libre',
    'Search shops, food, coffee': 'Busca tiendas, comida, café', 'Search names or what they do, like portraits': 'Busca nombres o lo que hacen, como retratos',
    'Nobody by that name yet. Try another word.': 'Todavía no hay nadie con ese nombre. Prueba otra palabra.',
    "Downtown business listings come from the Easton Main Street Initiative's": 'Los negocios del centro vienen del directorio',
    'directory.': 'de la Easton Main Street Initiative.', 'Someone missing?': '¿Falta alguien?', 'Add a listing, free': 'Agrega un anuncio, gratis', ', or send them the link.': ', o mándale el enlace.',
    'Painters': 'Pintores', 'Photographers': 'Fotógrafos', 'Makers': 'Artesanos', 'Mixed media': 'Técnica mixta', 'Available for hire': 'Disponibles para contratar',
    'Nobody has marked themselves available for hire yet. Creatives can do that on the': 'Todavía nadie se ha marcado como disponible para contratar. Los creativos pueden hacerlo en el',
    'Get Listed form': 'formulario de anuncios',
    'Creatives marked ACE are members of the': 'Los creativos marcados ACE son miembros de la', 'Arts Community of Easton': 'Arts Community of Easton', '. On the list?': '. ¿Estás en la lista?',
    'Send your photos, links and a few words': 'Mándanos tus fotos, enlaces y unas palabras', 'to fill in your page.': 'para completar tu página.',
    'A member artist of the Arts Community of Easton (ACE).': 'Artista miembro de la Arts Community of Easton (ACE).', 'Listed from the': 'Tomado del', 'ACE artist directory': 'directorio de artistas de ACE',
    "and we'll fill in your page.": 'y completamos tu página.', 'See the work': 'Ver su obra',
    'Painter': 'Pintor/a', 'Photographer': 'Fotógrafo/a', 'Printmaker': 'Grabador/a', 'Mixed Media Artist': 'Artista de técnica mixta', 'Mixed Media Illustrator': 'Ilustrador/a de técnica mixta',
    'Multidisciplinary Artist': 'Artista multidisciplinario/a', 'Resin Artist': 'Artista en resina', 'Sculptor/Collagist': 'Escultor/a y collagista', 'Ceramics, Collage, Sculptor': 'Cerámica, collage, escultura',
    'Painter Mixed Media Artist': 'Pintor/a y artista de técnica mixta', 'Painter in Oils, Pastels, Mixed-Media': 'Pintor/a en óleo, pastel y técnica mixta', 'Watercolor, Oil, Pen and Ink': 'Acuarela, óleo, pluma y tinta',
    'Artist · Designer · Creative production': 'Artista · Diseñadora · Producción creativa',
    'The creative practice of artist, designer and creative director Aerin Soroka: paintings, murals, websites, brand identities, guest experiences and workshops.':
      'La práctica creativa de la artista, diseñadora y directora creativa Aerin Soroka: pinturas, murales, sitios web, identidades de marca, experiencias para el público y talleres.',
    'DARK MARTHA STEWART is the creative practice of artist, designer, and creative director Aerin Soroka. With a career spanning fine art, branding, hospitality, and experiential design, Aerin has never believed creativity belongs to a single medium. What began as a childhood obsession with making things has evolved into a multidisciplinary career creating everything from original paintings and murals to websites, brand identities, immersive guest experiences, and educational workshops. Every project is approached with equal parts curiosity, craftsmanship, and a healthy disregard for staying in one lane.':
      'DARK MARTHA STEWART es la práctica creativa de la artista, diseñadora y directora creativa Aerin Soroka. Con una carrera que abarca las bellas artes, el diseño de marca, la hospitalidad y el diseño de experiencias, Aerin nunca ha creído que la creatividad pertenezca a un solo medio. Lo que empezó como una obsesión de niña por hacer cosas se convirtió en una carrera multidisciplinaria: desde pinturas y murales originales hasta sitios web, identidades de marca, experiencias inmersivas y talleres. Cada proyecto lleva partes iguales de curiosidad, oficio y un sano desinterés por quedarse en un solo carril.',
    "Whether you're dreaming of a new painting, mural, website, menu, brand identity, beverage program, or need a creative solution that doesn't fit neatly into a category, you're in the right place. Dark Martha Stewart is a home for bold ideas, thoughtful design and exciting collaborations.":
      'Ya sea que sueñes con una pintura nueva, un mural, un sitio web, un menú, una identidad de marca, un programa de bebidas, o necesites una solución creativa que no cabe en ninguna categoría, estás en el lugar correcto. Dark Martha Stewart es un hogar para ideas audaces, diseño bien pensado y colaboraciones emocionantes.',
    // map
    'Map of downtown Easton': 'Mapa del centro de Easton', 'A JavaScript library for interactive maps': 'Una biblioteca de JavaScript para mapas interactivos', 'Clear route': 'Quitar la ruta', 'Zoom in': 'Acercar', 'Zoom out': 'Alejar', 'contributors': 'colaboradores', 'Pin location': 'Marcar ubicación',
    // plan, postcards, Polaroids
    // verified
    'Verified': 'Verificado', 'details from the business itself': 'datos del propio negocio', 'details from the artist': 'datos del propio artista',
    'Is this your business?': '¿Es tu negocio?', 'Is this you?': '¿Eres tú?', 'Get verified': 'Verifícalo',
    'Add your hours, photos and logo. It’s free.': 'Agrega tu horario, fotos y logo. Es gratis.', 'Add your photos, links and a few words. It’s free.': 'Agrega tus fotos, enlaces y unas palabras. Es gratis.',
    // good to know (safety)
    'Good to know': 'Bueno saber', 'GOOD TO KNOW': 'BUENO SABER', 'Out late? Good to know': '¿Afuera tarde? Bueno saber',
    'Downtown Easton is a friendly place. Here’s what to know if you’re out late or something feels off.': 'El centro de Easton es un lugar amigable. Esto es lo que debes saber si estás afuera tarde o algo no se siente bien.',
    'Emergency? Call 911': '¿Emergencia? Llama al 911', 'Not an emergency? Easton police, through county dispatch:': '¿No es emergencia? Policía de Easton, por la central del condado:',
    'Neighborhood': 'Barrio', 'All Easton': 'Todo Easton', 'Downtown': 'Centro', 'West Ward': 'West Ward', 'College Hill': 'College Hill', 'South Side': 'South Side', 'Free Bridge · P’burg side': 'Free Bridge · lado de P’burg',
    'Centre Square to Union Square, across the Free Bridge: about {n} minutes on foot.': 'De Centre Square a Union Square, cruzando el Free Bridge: unos {n} minutos a pie.',
    'Cross the Free Bridge': 'Cruza el Free Bridge',
    'Downtown P’burg is a {n}-minute walk': 'El centro de P’burg queda a {n} minutos a pie',
    'See the walk on the map': 'Ver el camino en el mapa',
    'Centre Square': 'Centre Square',
    'Union Square · P’burg': 'Union Square · P’burg', 'The P’burg side is new on Little Apple.': 'El lado de P’burg es nuevo en Little Apple.',
    'West Ward is new on Little Apple.': 'West Ward es nuevo en Little Apple.', 'College Hill is new on Little Apple.': 'College Hill es nuevo en Little Apple.', 'South Side is new on Little Apple.': 'South Side es nuevo en Little Apple.', 'Own a business here? Get listed, free': '¿Tienes un negocio aquí? Inscríbete gratis',
    'Lit, open and staffed. Good places to wait for a ride instead of the curb.': 'Con luz, abiertos y con gente. Buenos lugares para esperar tu transporte en vez de la acera.',
    'Nothing downtown is open right now. If you’re waiting for a ride, wait somewhere well lit, like Centre Square.': 'Ahora no hay nada abierto en el centro. Si esperas transporte, espera en un lugar bien iluminado, como Centre Square.',
    'Getting home': 'De regreso a casa', 'S. 3rd Street Garage': 'Garaje de la calle S. 3rd', '123 S. Third St., behind City Hall, two blocks south of Centre Square': '123 S. Third St., detrás de la alcaldía, a dos cuadras al sur de Centre Square',
    'Leaving late? Walk with a friend and stick to lit streets.': '¿Sales tarde? Camina con alguien y quédate en calles con luz.', 'Waiting for a ride? Wait inside an open spot above.': '¿Esperas transporte? Espera adentro de uno de los lugares abiertos de arriba.',
    'Text someone your plan. You can send them your day from My plan.': 'Mándale tu plan a alguien. Puedes enviarle tu día desde Mi plan.',
    'Official sources:': 'Fuentes oficiales:', 'City of Easton police': 'Policía de la Ciudad de Easton', 'PA State Police Megan’s Law site': 'Sitio de la Ley Megan de la Policía Estatal de PA',
        'My plan': 'Mi plan', 'Nothing saved yet. Tap any event, then “Add to my plan,” and it’ll wait for you here. Your plan stays on this phone.':
      'Todavía no has guardado nada. Toca cualquier evento y luego “Agregar a mi plan”, y te esperará aquí. Tu plan se queda en este teléfono.',
    'Make it a postcard': 'Hazla postal', 'Greetings from Easton': 'Saludos desde Easton', 'Your plan as a postcard. Send it to whoever\'s coming.': 'Tu plan convertido en postal. Mándasela a quien venga contigo.',
    'Writing it out…': 'Escribiéndola…', 'Send it': 'Enviar', 'Save it': 'Guardar', 'A postcard from Easton with your plan': 'Una postal de Easton con tu plan',
    "The postcard didn't come out. Try again in a moment.": 'La postal no salió. Inténtalo de nuevo en un momento.',
    'Your Polaroid': 'Tu Polaroid', 'Made right here on your phone. Your photo isn\'t uploaded anywhere.': 'Hecha aquí mismo en tu teléfono. Tu foto no se sube a ningún lado.',
    'Shaking it like a Polaroid…': 'Sacudiéndola como una Polaroid…', 'Another frame': 'Otro marco', 'Use another photo': 'Usar otra foto', "That photo didn't take. Try another one.": 'Esa foto no funcionó. Prueba con otra.',
    'Greetings from': 'Saludos desde', 'D O W N T O W N   E A S T O N ,   P A': 'C E N T R O   D E   E A S T O N ,   P A', 'See you downtown.': 'Nos vemos en el centro.',
    'Downtown Easton': 'Centro de Easton',
    // home-screen tip
    'Keep Easton in your pocket': 'Lleva Easton en el bolsillo', 'Tap': 'Toca', 'It opens like an app, no download.': 'Se abre como una app, sin descargar nada.', 'Share': 'Compartir', ', then': ', y luego', 'Add to Home Screen': 'Agregar a inicio',
    '. It opens like an app, no download.': '. Se abre como una app, sin descargar nada.', 'Put it on your home screen. It opens like an app, no download.': 'Ponla en tu pantalla de inicio. Se abre como una app, sin descargar nada.',
    'Add it': 'Agregarla', 'Easton alerts are on.': 'Las alertas de Easton están activadas.', 'Turn off': 'Desactivar', 'Get Easton alerts': 'Recibe alertas de Easton', 'A heads-up on your phone when something good is happening in town. Once or twice a week, tops.': 'Un aviso en tu teléfono cuando pasa algo bueno en el pueblo. Una o dos veces por semana, como mucho.', 'Turn on alerts': 'Activar alertas', 'On iPhone and iPad, put the app on your home screen first: tap Share, then Add to Home Screen. Then open it from there and turn alerts on here.': 'En iPhone y iPad, primero pon la app en tu pantalla de inicio: toca Compartir y luego Agregar a inicio. Ábrela desde ahí y activa las alertas aquí.', 'One sec…': 'Un momento…', 'Your phone said no. You can allow notifications for this site in your phone’s settings, then try again.': 'Tu teléfono dijo que no. Puedes permitir notificaciones para este sitio en la configuración de tu teléfono y volver a intentarlo.', 'That didn’t work. Try again in a minute.': 'No funcionó. Inténtalo de nuevo en un minuto.', 'No thanks': 'No, gracias', 'Put Little Apple Easton on your home screen': 'Pon Little Apple Easton en tu pantalla de inicio', 'the Share button': 'el botón Compartir',

    // Get listed page
    'SEE THE APP →': 'VER LA APP →', 'For Easton businesses, creatives & artists': 'Para negocios, creativos y artistas de Easton', 'TWO RIVERS MEET HERE.': 'AQUÍ SE JUNTAN DOS RÍOS.',
    'So does everyone else.': 'Y todos los demás también.', 'Take over the app.': 'Toma la app.',
    'Little Apple Easton is a new, free guide to downtown, for the folks who live here and the folks just visiting. It puts the events, the map, the shops and restaurants, the creatives and the artists all in one place, with plans for a day or a night out. Your listing is free and takes about five minutes.':
      'Little Apple Easton es una guía nueva y gratis del centro, para la gente que vive aquí y la que está de visita. Reúne los eventos, el mapa, las tiendas y restaurantes, los creativos y los artistas en un solo lugar, con planes para salir de día o de noche. Tu anuncio es gratis y toma unos cinco minutos.',
    'What you get': 'Lo que recibes', 'A pin on the downtown map': 'Un punto en el mapa del centro', 'Plus one-tap directions, so people can actually find your door.': 'Con indicaciones de un toque, para que la gente encuentre tu puerta de verdad.',
    'A live OPEN sign': 'Un letrero de ABIERTO en vivo', 'Your hours show open or closed in real time. No more "are they open?" calls.': 'Tu horario muestra si estás abierto o cerrado en tiempo real. Se acabaron las llamadas de "¿están abiertos?".',
    'Your events on the calendar': 'Tus eventos en el calendario', 'Shows, sales, classes, open studios. People save them to their plan and show up.': 'Shows, ventas, clases, estudios abiertos. La gente los guarda en su plan y llega.',
    'A spot in Day & Night guides': 'Un lugar en las guías de Día y Noche', 'Date nights, kids\' days and art walks send people from one stop to the next. Yours could be one of them.':
      'Las noches de cita, los días de niños y los paseos de arte llevan a la gente de una parada a la otra. La tuya podría ser una de ellas.',
    'Creatives get hired': 'A los creativos los contratan', 'Service pros get booked': 'A los profesionales los contratan', 'No storefront? Stylists, nail techs, cleaners, web designers, lawyers and DJs get their own Services section in Town.': '¿Sin local? Estilistas, manicuristas, limpieza, diseñadores web, abogados y DJs tienen su propia sección de Servicios en Ciudad.', 'Photographers, designers, printers and musicians, listed right where local businesses go looking.': 'Fotógrafos, diseñadores, imprentas y músicos, justo donde los negocios locales van a buscar.',
    'List your spot →': 'Agrega tu lugar →', 'Add an event →': 'Agrega un evento →', 'Sign up as a creative →': 'Inscríbete como creativo →', 'Sign up as a service pro →': 'Inscríbete como profesional →', 'Add yours →': 'Agrega el tuyo →', 'Put your happy hour or daily special in the app, right when it\'s on.': 'Pon tu happy hour o especial del día en la app, justo cuando está activo.',
    'Artists get featured': 'Los artistas se destacan', 'Each month an artist gets the home screen, along with where to see or buy the work.': 'Cada mes un artista ocupa la pantalla principal, con dónde ver o comprar su obra.',
    'How it works': 'Cómo funciona', 'Tell us about you': 'Cuéntanos de ti', 'Fill out the form below. Add a photo if you have a good one.': 'Llena el formulario de abajo. Agrega una foto si tienes una buena.',
    'A person reads it': 'Una persona lo lee', 'Not a bot. We check every listing before it goes live, usually within a few days.': 'No un robot. Revisamos cada anuncio antes de publicarlo, casi siempre en unos pocos días.',
    "You're on the map": 'Ya estás en el mapa', 'Your listing shows up in the app. Something changes? Send the form again with the same name.': 'Tu anuncio aparece en la app. ¿Cambió algo? Manda el formulario otra vez con el mismo nombre.',
    'Tell us about your place': 'Cuéntanos de tu lugar', 'Leave this empty': 'Deja esto vacío', 'What are you listing?': '¿Qué vas a anunciar?', 'Business': 'Negocio', 'Event': 'Evento',
    'What people will see': 'Lo que la gente verá', 'Business name': 'Nombre del negocio', 'Category': 'Categoría', 'Choose one': 'Escoge uno', 'Café or bakery': 'Café o panadería', 'Bar': 'Bar',
    'Attraction or venue': 'Atracción o local de eventos', 'Other': 'Otro', 'Street address': 'Dirección', 'Puts you on the map.': 'Te pone en el mapa.',
    "Write them however's easiest. They're what light up your OPEN sign.": 'Escríbelo como te sea más fácil. Es lo que enciende tu letrero de ABIERTO.',
    'Price range': 'Rango de precios', "Doesn't apply": 'No aplica', 'Describe your business in a sentence or two': 'Describe tu negocio en una o dos oraciones', 'Website or Instagram': 'Sitio web o Instagram',
    'Public phone': 'Teléfono público', 'Photo': 'Foto', 'Optional. Your storefront, your work or your face. Under 8 MB.': 'Opcional. Tu fachada, tu trabajo o tu cara. Menos de 8 MB.',
    'Just for us': 'Solo para nosotros', 'We only use these to check in with you. They never show up in the app.': 'Solo los usamos para comunicarnos contigo. Nunca aparecen en la app.',
    'Your name': 'Tu nombre', 'Email': 'Correo electrónico', 'Optional.': 'Opcional.',
    'I can speak for this listing, and I agree it can be shown publicly in Little Apple Easton.': 'Puedo hablar por este anuncio, y acepto que se muestre públicamente en Little Apple Easton.',
    'Send my listing': 'Enviar mi anuncio', 'Good questions': 'Buenas preguntas', 'Does it cost anything?': '¿Cuesta algo?',
    'No. Listings are free and always will be. Guides are picked for what makes a good day in Easton, and nobody can buy their way into one. The one paid spot is a':
      'No. Los anuncios son gratis y siempre lo serán. Las guías se escogen por lo que hace un buen día en Easton, y nadie puede pagar para salir en una. El único espacio pagado es una',
    'takeover': 'promoción', ', and takeovers are always labeled.': ', y las promociones siempre están marcadas.',
    'Who is behind Little Apple Easton?': '¿Quién está detrás de Little Apple Easton?',
    "Neighbors. It's an independent project built here in Easton, to make downtown easier to explore for the people who live here and the people passing through.":
      'Vecinos. Es un proyecto independiente hecho aquí en Easton, para que sea más fácil explorar el centro, tanto para quienes viven aquí como para quienes están de paso.',
    'How do I change my listing later?': '¿Cómo cambio mi anuncio después?', 'Send this form again with the same name and tell us what changed. We\'ll take care of it.': 'Manda este formulario otra vez con el mismo nombre y dinos qué cambió. Nosotros nos encargamos.',
    'What are the "Example" listings in the app?': '¿Qué son los anuncios de "Ejemplo" en la app?',
    "We're just getting started. The examples show how things will look, and they step aside as real listings come in.": 'Apenas estamos empezando. Los ejemplos muestran cómo se verán las cosas, y se van quitando a medida que llegan anuncios de verdad.',
    'Who sees my email and phone?': '¿Quién ve mi correo y mi teléfono?', "Only the person who reviews listings. We use them to check details with you, and they're never published.": 'Solo la persona que revisa los anuncios. Los usamos para confirmar detalles contigo, y nunca se publican.',
    'Your listing will look like this': 'Tu anuncio se verá así', 'Your business': 'Tu negocio', 'Your description appears here.': 'Tu descripción aparece aquí.', 'This updates as you type.': 'Esto se actualiza mientras escribes.',
    'Preview of your listing': 'Vista previa de tu anuncio', 'Category': 'Categoría',
    'Painting, portraits, printmaking, jazz guitar…': 'Pintura, retratos, grabado, guitarra de jazz…', 'Free, $15, $28–$45': 'Gratis, $15, $28–$45', 'Every Thursday through December': 'Todos los jueves hasta diciembre',
    'Mon closed\nTue–Thu 11 AM–9 PM\nFri–Sat 11 AM–11 PM\nSun 10 AM–3 PM': 'lun cerrado\nmar–jue 11 a. m.–9 p. m.\nvie–sáb 11 a. m.–11 p. m.\ndom 10 a. m.–3 p. m.',
    'Portraits from $175 a session': 'Retratos desde $175 la sesión', 'A shop, gallery, venue or website': 'Una tienda, galería, local o sitio web', 'Your name or studio name': 'Tu nombre o el de tu estudio',
    'What do you make or do?': '¿Qué haces o creas?', 'Studio address': 'Dirección del estudio', 'Optional. Only if people can visit you.': 'Opcional. Solo si la gente puede visitarte.',
    "I'm available for hire: commissions, freelance work or gigs.": 'Estoy disponible para contratar: encargos, trabajos independientes o presentaciones.',
    'What you offer and starting rates': 'Lo que ofreces y tus precios desde', 'Where can people see or buy your work?': '¿Dónde puede la gente ver o comprar tu obra?',
    'Tell people about your work in a sentence or two': 'Cuéntale a la gente de tu trabajo en una o dos oraciones', "I'd like to be considered as a featured artist on the home screen.": 'Me gustaría que me consideren como artista destacado en la pantalla principal.',
    'What you make or do': 'Lo que haces o creas', 'Event name': 'Nombre del evento', 'Date': 'Fecha', 'Starts': 'Empieza', 'Ends': 'Termina', 'Type of event': 'Tipo de evento', 'Market or sale': 'Mercado o venta',
    'Does it repeat?': '¿Se repite?', 'Leave empty for a one-time event.': 'Déjalo vacío si es un evento de una sola vez.', 'Where is it?': '¿Dónde es?', 'Venue name and street address.': 'Nombre del lugar y dirección.',
    'Describe the event in a sentence or two': 'Describe el evento en una o dos oraciones', 'Your event': 'Tu evento', 'Venue': 'Lugar', 'Your studio': 'Tu estudio', 'FOR HIRE': 'SE CONTRATA',
    'What you offer': 'Lo que ofreces', 'See the work': 'Ver su obra', 'Studio': 'Estudio',
    'Get listed · Little Apple Easton': 'Anúnciate · Little Apple Easton',

    // Takeovers page
    'For Easton businesses, vendors & artists': 'Para negocios, vendedores y artistas de Easton', 'Take over the': 'Toma la',
    "Listings are free and always will be. Takeovers are the one spot on Little Apple Easton you can book: a business each week, an artist each month, and extra vendor spots when the holidays roll in. Every takeover is labeled, so people always know what they're looking at.":
      'Los anuncios son gratis y siempre lo serán. Las promociones son el único espacio de Little Apple Easton que se puede reservar: un negocio cada semana, un artista cada mes y espacios extra para vendedores cuando llegan las fiestas. Cada promoción está marcada, así la gente siempre sabe lo que está viendo.',
    'Four ways in': 'Cuatro maneras de entrar', 'Business · 4 a month': 'Negocio · 4 al mes', 'Week takeover': 'Promoción de una semana', 'One business owns the week, Monday to Sunday.': 'Un negocio es dueño de la semana, de lunes a domingo.',
    'Your sign at the top of Today, lit in neon': 'Tu letrero arriba en Hoy, encendido en neón', 'An offer or news, in your words': 'Una oferta o noticia, en tus palabras', 'A Takeover tag on your listing and pin': 'Una etiqueta de Promoción en tu anuncio y en tu punto del mapa',
    '· per week': '· por semana', 'Artist · 1 a month': 'Artista · 1 al mes', 'Artist takeover': 'Promoción de artista', 'A trade: your graphics for a month on the front of the app.': 'Un intercambio: tus gráficos por un mes en la portada de la app.',
    'Your artwork across the top of Today': 'Tu arte de lado a lado arriba en Hoy', 'Your profile featured all month, with a credit and a link': 'Tu perfil destacado todo el mes, con crédito y enlace', "Your work becomes part of the app's look": 'Tu obra pasa a ser parte del look de la app',
    '· no fee either way': '· nadie le paga a nadie', 'Vendor spot': 'Espacio de vendedor', 'Holiday season': 'Temporada navideña',
    'During the holidays, the app gets its own Gifts tab, and every vendor gets a spot on it. We push Christmas in these parts.': 'En las fiestas, la app tiene su propia pestaña de Regalos, y cada vendedor tiene su espacio ahí. Por aquí la Navidad se celebra en grande.',
    'Your own gift tag on the Gifts tab, with a photo': 'Tu propia etiqueta de regalo en la pestaña Regalos, con foto', 'Up to five gift ideas, with prices': 'Hasta cinco ideas para regalar, con precios',
    'Your listing in the holiday vendors list': 'Tu anuncio en la lista de vendedores navideños', 'Your holiday offer, all season': 'Tu oferta navideña, toda la temporada', "Lit in the season's colors": 'Encendido con los colores de la temporada',
    '· per season': '· por temporada', 'Presenting sponsor · 1 a year': 'Patrocinador principal · 1 al año', 'Presented by you': 'Presentado por ti',
    'One business or group puts its name on the whole app for a year, and helps keep it free for everyone.': 'Un negocio o grupo pone su nombre en toda la app por un año, y ayuda a que siga siendo gratis para todos.',
    '"Presented by" your name, under the Little Apple Easton sign on Today, every day': '"Presentado por" tu nombre, debajo del letrero de Little Apple Easton en Hoy, todos los días',
    'A link to your listing or your site': 'Un enlace a tu anuncio o tu sitio', 'Only one sponsor at a time': 'Un solo patrocinador a la vez', 'Ask about pricing': 'Pregunta por el precio',
    'Open.': 'Disponible.', 'Nobody has it yet.': 'Nadie lo tiene todavía.', 'Taken': 'Tomado', 'Ask to be next.': 'Pide ser el próximo.',
    'Founding prices. Book now and keep your rate for a year, even after prices go up.': 'Precios de lanzamiento. Reserva ahora y mantén tu precio por un año, aunque suban los precios.',
    "What's open": 'Qué hay disponible', 'Business weeks': 'Semanas para negocios', 'Artist months': 'Meses para artistas', 'Holiday vendor spots': 'Espacios para vendedores navideños',
    'spots left.': 'espacios disponibles.', 'Booked': 'Reservado', 'Open': 'Disponible',
    "The calendar didn't load. You can still send a request below.": 'El calendario no cargó. Igual puedes mandar una solicitud abajo.', 'Loading the calendar…': 'Cargando el calendario…',
    'Request a takeover': 'Pide una promoción', 'What kind?': '¿De qué tipo?', 'Business week': 'Semana de negocio', 'Artist month': 'Mes de artista', 'Holiday vendor': 'Vendedor navideño', 'Presenting sponsor': 'Patrocinador principal',
    'The details': 'Los detalles', "Booked slots aren't shown.": 'Los espacios reservados no aparecen.', 'Any time that works': 'Cuando funcione',
    'What would you show or offer?': '¿Qué mostrarías u ofrecerías?', "An offer, news, a launch. Write it plainly; we'll fit it to the app.": 'Una oferta, una noticia, un lanzamiento. Escríbelo sencillo; nosotros lo acomodamos a la app.',
    'Website, Instagram or portfolio': 'Sitio web, Instagram o portafolio',
    "I understand this is a request. If it's approved I'll get an invoice, and the spot is mine once it's paid. Takeovers are labeled in the app.": 'Entiendo que esto es una solicitud. Si la aprueban recibiré una factura, y el espacio es mío cuando la pague. Las promociones se marcan en la app.',
    'Send my request': 'Enviar mi solicitud', 'How do I pay?': '¿Cómo pago?',
    "You don't pay to ask. We read every request, and if it's a fit you get an invoice. The spot is yours once it's paid.": 'Preguntar no cuesta. Leemos cada solicitud, y si encaja te llega una factura. El espacio es tuyo cuando la pagas.',
    'Does a takeover change my free listing?': '¿Una promoción cambia mi anuncio gratis?', 'No. Your listing stays free and stays put. A takeover adds a spotlight on top of it for the week.': 'No. Tu anuncio sigue gratis y en su lugar. La promoción le agrega un reflector por esa semana.',
    "Will people know it's a takeover?": '¿La gente sabrá que es una promoción?', "Yes. Every takeover carries a Takeover tag. Guides, the featured listings and the regular directory can't be bought.": 'Sí. Cada promoción lleva una etiqueta de Promoción. Las guías, los anuncios destacados y el directorio normal no se pueden comprar.',
    'What do artists send?': '¿Qué mandan los artistas?',
    'A wide piece for the top of the app (about 2400 by 1200 pixels, or a drawing we can scan), plus anything you want to lend the app that month: lettering, icons, little drawings. You keep the rights; we credit you everywhere it shows.':
      'Una pieza ancha para la parte de arriba de la app (unos 2400 por 1200 píxeles, o un dibujo que podamos escanear), y lo que quieras prestarle a la app ese mes: letras, íconos, dibujitos. Los derechos son tuyos; te damos crédito en todos lados donde aparezca.',
    'Can we say anything we want?': '¿Podemos decir lo que queramos?', 'Almost. Keep it true and specific. No "best in town" claims, no hype words. We\'ll help it sound like Easton.': 'Casi. Que sea cierto y específico. Nada de "lo mejor de la ciudad", nada de exageraciones. Te ayudamos a que suene a Easton.',
    'Artist name': 'Nombre del artista', 'What would you make for the app?': '¿Qué harías para la app?', 'A sketch of the idea is plenty. Link to your work below.': 'Con un boceto de la idea basta. Pon el enlace a tu obra abajo.',
    'I understand this is a trade: my graphics for a month on the app, with credit. No fee either way. I keep the rights.': 'Entiendo que esto es un intercambio: mis gráficos por un mes en la app, con crédito. Nadie le paga a nadie. Los derechos siguen siendo míos.',
    'What will you offer this season?': '¿Qué vas a ofrecer esta temporada?', "A year, starting when it's approved": 'Un año, desde que lo aprueben', "Tell us about you, and how you'd like your name to read": 'Cuéntanos de ti, y cómo quieres que se lea tu nombre',
    'Takeovers · Little Apple Easton': 'Promociones · Little Apple Easton',

    // thanks page
    "Thanks. You're in the current now.": 'Gracias. Ya estás en la corriente.',
    "A real person will read your listing, usually within a few days, and we'll reach out if anything needs a second look. Once it's approved, you're on the map.": 'Una persona de verdad leerá tu anuncio, casi siempre en unos pocos días, y te escribiremos si algo necesita otra mirada. Cuando lo aprueben, ya estás en el mapa.',
    'Know another business, maker or artist who belongs here? Send them this page. The more of Easton that flows in, the better it gets.': '¿Conoces otro negocio, artesano o artista que debería estar aquí? Mándale esta página. Mientras más de Easton fluya hacia acá, mejor se pone.',
    'Open the app': 'Abrir la app', 'Send another listing': 'Enviar otro anuncio', 'Thanks · Little Apple Easton': 'Gracias · Little Apple Easton',

    // privacy page
    'Privacy · Little Apple Easton': 'Privacidad · Little Apple Easton', 'Privacy, in plain words': 'Privacidad, en palabras claras',
    "Little Apple Easton is a free guide to downtown. It doesn't need to know who you are, so it mostly doesn't.": 'Little Apple Easton es una guía gratis del centro. No necesita saber quién eres, así que casi no lo sabe.',
    'No accounts.': 'Sin cuentas.', 'Nobody signs up or logs in.': 'Nadie se registra ni inicia sesión.', 'No ads, no trackers.': 'Sin anuncios publicitarios ni rastreadores.',
    'Nothing from ad networks or social media runs in the app.': 'Nada de redes de publicidad ni de redes sociales funciona dentro de la app.', 'No cookies.': 'Sin cookies.', 'None, from us or anyone else.': 'Ninguna, ni nuestra ni de nadie más.',
    'Your photos stay on your phone.': 'Tus fotos se quedan en tu teléfono.', 'Polaroids and postcards are made on your device and never uploaded.': 'Las Polaroids y las postales se hacen en tu teléfono y nunca se suben.',
    'What stays on your phone': 'Lo que se queda en tu teléfono', "A few things are saved in your own browser's storage, and nowhere else:": 'Unas pocas cosas se guardan en tu propio navegador, y en ningún otro lugar:',
    'Your plan (the events you save)': 'Tu plan (los eventos que guardas)', 'Whether you chose English or Spanish': 'Si escogiste inglés o español',
    "That you've seen the welcome screen, and today's date (so the visitor count below counts you once a day)": 'Que ya viste la pantalla de bienvenida, y la fecha de hoy (para que el conteo de visitas de abajo te cuente una vez al día)',
    'A note of where the weather comes from, so it loads faster': 'Una nota de dónde viene el tiempo, para que cargue más rápido',
    "Clearing your browser's data for this site removes all of it.": 'Si borras los datos de tu navegador para este sitio, se borra todo.',
    'The visitor count': 'El conteo de visitas',
    'To know whether the app is useful (and to show sponsors it\'s worth supporting), it counts visits. For each visit it records only which screen was opened, and which listing, event, creative, guide or link out was tapped, or that a postcard or Polaroid was made. Once a day your phone adds one to "visitors today."':
      'Para saber si la app es útil (y para mostrarles a los patrocinadores que vale la pena apoyarla), cuenta las visitas. De cada visita solo anota qué pantalla se abrió, y qué anuncio, evento, creativo, guía o enlace externo se tocó, o que se hizo una postal o una Polaroid. Una vez al día tu teléfono suma uno a "visitantes de hoy".',
    'It does not record your IP address, your device, your location or anything that could identify you. The totals are the only thing kept.': 'No anota tu dirección IP, tu aparato, tu ubicación ni nada que pueda identificarte. Solo se guardan los totales.',
    'Polaroids and postcards': 'Polaroids y postales',
    "When you make a Polaroid, the photo is framed right on your phone. It isn't sent to us or anyone else unless you choose to share it yourself. The app only counts that a Polaroid or postcard was made, and for which event or place.":
      'Cuando haces una Polaroid, la foto se enmarca ahí mismo en tu teléfono. No nos llega a nosotros ni a nadie, a menos que tú decidas compartirla. La app solo cuenta que se hizo una Polaroid o una postal, y para qué evento o lugar.',
    'Forms you send us': 'Formularios que nos mandas',
    "The Get Listed and Takeover forms are sent through Netlify, which hosts the site. What you write about your business, art or event is meant to be shown in the app once it's approved. Your contact name, email and phone are only used to reach you about that listing or request. They're never shown in the app, shared or sold.":
      'Los formularios de anuncios y de promociones se envían a través de Netlify, que aloja el sitio. Lo que escribes sobre tu negocio, tu arte o tu evento es para mostrarse en la app cuando se apruebe. Tu nombre de contacto, correo y teléfono solo se usan para comunicarnos contigo sobre ese anuncio o solicitud. Nunca se muestran en la app, ni se comparten ni se venden.',
    'Who else is involved': 'Quién más participa', 'Netlify': 'Netlify', 'hosts the site. Like any web host, its servers see standard request information (such as your IP address) to deliver pages.': 'aloja el sitio. Como cualquier servicio de alojamiento, sus servidores ven la información normal de cada visita (como tu dirección IP) para entregar las páginas.',
    'The National Weather Service': 'El Servicio Nacional de Meteorología', "provides the weather. Your phone asks it for Easton's forecast directly.": 'da el tiempo. Tu teléfono le pide el pronóstico de Easton directamente.',
    'provides the map. Your phone loads the map pictures from its servers.': 'da el mapa. Tu teléfono carga las imágenes del mapa desde sus servidores.', 'Events and river levels': 'Los eventos y el nivel de los ríos',
    "are fetched by our server from the public calendars of Shop Downtown Easton, the Easton Public Market and the Easton Farmers' Market, and from NOAA's river gauges. Your phone doesn't contact those sites unless you tap a link to them.":
      'los busca nuestro servidor en los calendarios públicos de Shop Downtown Easton, el Easton Public Market y el Easton Farmers\' Market, y en los medidores de río de NOAA. Tu teléfono no se comunica con esos sitios a menos que toques un enlace hacia ellos.',
    'Links out to websites, menus and tickets take you to other sites with their own privacy rules.': 'Los enlaces a sitios web, menús y boletos te llevan a otros sitios con sus propias reglas de privacidad.',
    "Photos sent with a listing are kept with the site so they can be shown once the listing is approved. A listing that's turned down is deleted, photo and all.": 'Las fotos que se mandan con un anuncio se guardan con el sitio para poder mostrarlas cuando se apruebe el anuncio. Si un anuncio no se aprueba, se borra, con foto y todo.',
    'Questions': 'Preguntas',
    'Little Apple Easton is made in Easton by Dark Martha Stewart. Questions about privacy, or a listing you want changed or taken down: get in touch through': 'Little Apple Easton se hace en Easton, por Dark Martha Stewart. Para preguntas sobre privacidad, o un anuncio que quieras cambiar o quitar, escríbenos a través de',
    'Last updated December 1, 2026. If this changes, the date above changes with it.': 'Última actualización: 1 de diciembre de 2026. Si esto cambia, la fecha de arriba cambia también.',
    "What Little Apple Easton keeps, and what it doesn't. In plain words.": 'Lo que Little Apple Easton guarda, y lo que no. En palabras claras.',

    'Open right now and not on this list?': '¿Abierto ahora y no estás en esta lista?', 'Tell us your hours and your OPEN sign lights up here.': 'Mándanos tu horario y tu letrero de ABIERTO se enciende aquí.', 'Add your hours →': 'Agrega tu horario →',
    'Meet our newest menu addition! Organic chili with true bone broth, 100% gluten free.': '¡Lo nuevo del menú! Chili orgánico con caldo de hueso de verdad, 100% sin gluten.', 'Let it snow… and let the cocoa cake pops steal the show. With @soul_nd_sweets': 'Que nieve… y que los cake pops de chocolate se roben el show. Con @soul_nd_sweets', 'Happy Sunday from Terra Cafe!': '¡Feliz domingo desde Terra Cafe!',
    'Send Easton home': 'Llévate Easton', 'Postcards': 'Postales', 'Polaroids': 'Polaroids', 'Make a postcard': 'Hacer una postal',
    "Turn your plan, or any Day & Night guide, into a postcard and text it to whoever's coming.": 'Convierte tu plan, o cualquier guía de Día y Noche, en una postal y mándasela a quien venga contigo.',
    "Snap a selfie while you're out and get it back framed, with where you were and when.": 'Tómate un selfie cuando salgas y te lo devolvemos enmarcado, con dónde estabas y cuándo.',
    'Pick a plan to send. Or save a few events to My plan and make a postcard of your own night.': 'Escoge un plan para enviar. O guarda algunos eventos en Mi plan y haz una postal de tu propia noche.',
    'A Little Apple Easton postcard': 'Una postal de Little Apple Easton', 'An Little Apple Easton Polaroid': 'Una Polaroid de Little Apple Easton',
    'you + me': 'tú + yo',
    'Skip the boring text invite. Plan the day and send it as a digital postcard.': 'Olvídate de la invitación aburrida por texto. Planea el día y mándalo como una postal digital.',
    "Instafamous! Document your day or night in the Little Apple and share your adventures with your people. After all… it's a great day.": '¡Famoso en Instagram! Documenta tu día o tu noche en la Little Apple y comparte tus aventuras con tu gente. Después de todo… es un gran día.',
    'A Polaroid selfie made with Little Apple Easton': 'Un selfie Polaroid hecho con Little Apple Easton',
    'Play WJRH, Lafayette College radio, live': 'Escuchar WJRH, la radio de Lafayette College, en vivo', 'Stop WJRH, Lafayette College radio': 'Parar WJRH, la radio de Lafayette College',
    'Live now': 'En vivo', 'Lafayette radio': 'Radio Lafayette', "Can't reach it now": 'No conecta ahora',
    'WJRH radio': 'La radio WJRH', "(Lafayette College's student station) streams from Lafayette's server, only if you tap play.": '(la emisora estudiantil de Lafayette College) se transmite desde el servidor de Lafayette, solo si tocas reproducir.',
    'Like this app?': '¿Te gusta esta app?', 'I make things like this: apps, websites, brands, murals and menus, by hand, in Easton.': 'Hago cosas como esta: apps, sitios web, marcas, murales y menús, a mano, en Easton.',
    'Work with Dark Martha Stewart →': 'Trabaja con Dark Martha Stewart →', 'More from Dark Martha Stewart': 'Más de Dark Martha Stewart', 'The studio': 'El estudio',
    'Martha, the study app': 'Martha, la app para estudiar', 'Made in Easton by Dark Martha Stewart': 'Hecho en Easton por Dark Martha Stewart', 'More from Dark Martha Stewart ': 'Más de Dark Martha Stewart',
    'Bulletin board': 'Tablón de anuncios', 'Notes from people downtown. A kindness you saw, your go-to order, a deal you loved.': 'Notas de la gente del centro. Un gesto amable que viste, tu pedido de siempre, una oferta que te encantó.',
    'Pin a note': 'Clava una nota', 'Pin a Polaroid': 'Clava una Polaroid', 'See the whole board': 'Ver todo el tablón', 'A Polaroid someone pinned': 'Una Polaroid que alguien clavó',
    'Nowhere in particular': 'Ningún lugar en particular', 'It goes up on the board once Martha reads it. Keep it kind.': 'Se publica en el tablón cuando Martha la lea. Que sea amable.',
    'Your note': 'Tu nota', 'My go-to order, a kindness I saw, a deal I loved…': 'Mi pedido de siempre, un gesto amable, una oferta que me encantó…', 'Tag a spot (optional)': 'Etiqueta un lugar (opcional)',
    'Sign it (optional)': 'Fírmala (opcional)', 'first name, initials or @handle': 'nombre, iniciales o @usuario', 'Pin it': 'Clávala', 'Pinned!': '¡Clavada!',
    'Thanks. Your note goes up on the board once Martha reads it.': 'Gracias. Tu nota se publica en el tablón cuando Martha la lea.', 'That didn’t go through. Check your signal and try again.': 'No se envió. Revisa tu señal e inténtalo de nuevo.',
    'Pin it to the board': 'Clávala en el tablón', 'Tag the spot': 'Etiqueta el lugar', 'Say something (optional)': 'Di algo (opcional)', 'Credit (optional)': 'Crédito (opcional)',
    'It’s OK for the spot I tagged to repost my Polaroid, with credit.': 'Está bien que el lugar que etiqueté vuelva a publicar mi Polaroid, con crédito.', 'Pinned! It goes up on the board once Martha checks it.': '¡Clavada! Se publica en el tablón cuando Martha la revise.',
    'On the bulletin board': 'En el tablón de anuncios', 'Pin a note about this spot': 'Clava una nota sobre este lugar',
    'Easton Public Market logo': 'Logo del Easton Public Market', 'NEW!': '¡NUEVO!', "Let's be good apples and plant the right seeds.": 'Seamos buenas manzanas y sembremos las semillas correctas.', 'Hours and every vendor inside': 'Su horario y todos los puestos de adentro',
    'Easton Public Market': 'Easton Public Market',
    'Check holiday hours': 'Confirma el horario festivo', 'Small Bites are taking a break for Christmas. Happy hours and specials are back after the holiday.': 'Los Small Bites descansan por Navidad. Los happy hours y especiales vuelven después del feriado.',
    // Games, the Easton crossword
    'Games': 'Juegos', 'GAMES': 'JUEGOS', 'Easton Crossword': 'Crucigrama de Easton', 'Across': 'Horizontal', 'Down': 'Vertical', 'blank': 'vacío',
    'Solved, with a little help': 'Resuelto, con un poco de ayuda', 'Solved!': '¡Resuelto!', "Here's what you just learned": 'Lo que acabas de aprender',
    'Pick another puzzle': 'Escoge otro crucigrama', 'I solved Easton crossword': 'Resolví el crucigrama de Easton', 'with no help': 'sin ayuda',
    'Loading…': 'Cargando…', 'All puzzles': 'Todos los crucigramas', 'Type a letter': 'Escribe una letra', 'Previous clue': 'Pista anterior', 'Next clue': 'Pista siguiente',
    'Check': 'Revisar', 'Reveal word': 'Ver la palabra', 'Start over': 'Empezar de nuevo', 'Play your way through Easton history, one fun fact at a time': 'Juega con la historia de Easton, un dato curioso a la vez',
    'Solved': 'Resuelto', 'Keep going': 'Sigue', 'clues': 'pistas', 'Every answer is a real piece of Easton history. Solve one to read the stories behind it.': 'Cada respuesta es un pedazo real de la historia de Easton. Resuelve uno para leer las historias detrás. Las pistas están en inglés.',
    // Guess the Spot
    'Guess the Spot': 'Adivina el lugar', 'Where in Easton?': '¿Dónde en Easton?', "Today's close-up. Can you name the spot?": 'El acercamiento de hoy. ¿Sabes qué lugar es?',
    'You got it in': 'Lo adivinaste en', 'New one tomorrow.': 'Mañana hay otro.', 'This one got you. New one tomorrow.': 'Este te ganó. Mañana hay otro.',
    'Streak': 'Racha', 'days': 'días', 'See it': 'Ver cuál era', 'Keep guessing': 'Sigue adivinando', 'Play': 'Jugar',
    'A close-up of a downtown spot': 'Un acercamiento de un lugar del centro', 'You got it!': '¡Lo adivinaste!', 'It was': 'Era', 'In': 'En',
    'guess': 'intento', 'guesses': 'intentos', 'Better luck tomorrow.': 'Mañana tendrás más suerte.', 'A new spot shows up every day.': 'Cada día sale un lugar nuevo.',
    'Share it': 'Compártelo', 'Name this downtown spot. Every miss zooms out a little.': 'Adivina este lugar del centro. Cada fallo aleja la foto un poco.',
    'guess left': 'intento más', 'guesses left': 'intentos más', 'Zoomed out a little.': 'La foto se alejó un poco.', 'Type a business name': 'Escribe el nombre de un negocio',
    'No spot by that name. Try another word.': 'No hay un lugar con ese nombre. Prueba otra palabra.',
    "I got today's Easton spot in": 'Adiviné el lugar de Easton de hoy en', 'Can you?': '¿Y tú?', "Today's Easton spot got me. Can you get it?": 'El lugar de Easton de hoy me ganó. ¿Tú lo adivinas?', 'Copied': 'Copiado',
    'Easton honors': 'Honores de Easton', 'Feel-good story of the week': 'La buena noticia de la semana', 'Musician of the month': 'Músico del mes', 'Easton employee of the month': 'Empleado de Easton del mes',
    'Nominate on a comment card': 'Nomina en una tarjeta de comentarios', 'Nominate the next one': 'Nomina al siguiente', 'Nominated': 'Nominado', 'This card is for': 'Esta tarjeta es para', 'A comment': 'Un comentario',
    'Seen something good happen in Easton? A kindness, a comeback, a neighbor who showed up?': '¿Viste algo bueno en Easton? Un gesto amable, alguien que salió adelante, un vecino que estuvo ahí?',
    'Who’s the Easton musician everyone should hear? Bands, buskers, choirs, solo acts, anyone with a song.': '¿Qué músico de Easton todos deberían escuchar? Bandas, músicos callejeros, coros, solistas, cualquiera con una canción.',
    'Who makes your day downtown? The server, the clerk, the bus driver who always waves.': '¿Quién te alegra el día en el centro? El mesero, la cajera, el chofer del autobús que siempre saluda.',
    'Who or what is the story about?': '¿De quién o de qué trata la historia?', 'Tell us the story:': 'Cuéntanos la historia:', 'the barista who walked a lost dog home…': 'la barista que llevó a casa a un perro perdido…',
    'Musician or band': 'Músico o banda', 'Why should everyone hear them?': '¿Por qué todos deberían escucharlos?', 'where they play, what they sound like…': 'dónde tocan, cómo suenan…',
    'Their name, and where they work': 'Su nombre y dónde trabaja', 'What makes them great?': '¿Qué los hace geniales?', 'remembers my order, makes everyone laugh…': 'recuerda mi pedido, hace reír a todos…',
    'Who are you nominating?': '¿A quién nominas?', 'Thanks for the nomination.': 'Gracias por la nominación.', 'Your nomination is headed to management.': 'Tu nominación va camino a la gerencia.',
    'Business of the week': 'Negocio de la semana', 'Nominate next month’s business of the week here': 'Nomina aquí al negocio de la semana del próximo mes',
    'Your art here': 'Tu arte aquí', 'Easton artists · free': 'Artistas de Easton · gratis', 'Submit your art →': 'Envía tu arte →',
    'A colorful painting of hands pouring a martini, hanging in a downtown cafe': 'Una pintura colorida de manos sirviendo un martini, colgada en un café del centro',
    'Make art in Easton? Each month an artist gets this spot on the home screen, with where to see or buy the work. Send yours in today. It’s free.': '¿Haces arte en Easton? Cada mes un artista tiene este lugar en la pantalla de inicio, con dónde ver o comprar su obra. Envía la tuya hoy. Es gratis.',
    'Name this app: winner!': '¡El ganador de ponle nombre a la app!', 'Visit Tomatillo Social →': 'Visita Tomatillo Social →',
    "What does he win? Jack! Kidding. Thomas gets bragging rights and a little free advertising. He's Easton's go-to social media guru. Get in touch and see how Tomatillo Social can help your business thrive in a digital world.": '¿Y qué se gana? ¡Nada! Es broma. Thomas se lleva el derecho a presumir y un poco de publicidad gratis. Es el gurú de las redes sociales de Easton. Escríbele y descubre cómo Tomatillo Social puede ayudar a tu negocio a crecer en el mundo digital.',
    'Live': 'En vivo', 'Playing · tap to stop': 'Sonando · toca para parar', 'Tap for Lafayette College radio': 'Toca para la radio de Lafayette College',
    'Bite': 'Bite',
    'Market': 'Mercado', 'Inside the market': 'Dentro del mercado', 'Inside the Easton Public Market': 'Dentro del Easton Public Market',
    'Have a stand in the market?': '¿Tienes un puesto en el mercado?', 'Get listed, free': 'Inscríbete gratis', 'Search the market': 'Busca en el mercado',
    'Show the app at the counter, get a little something.': 'Muestra la app en el mostrador y llévate un detallito.',
    'Happy hours and daily specials around town.': 'Happy hours y especiales del día por la ciudad.',
    'Happy hours and daily specials from downtown.': 'Happy hours y especiales del día del centro.',
    'Own a business? Add your happy hour': '¿Tienes un negocio? Agrega tu happy hour',
    'Or add your happy hour to Small Bites': 'O agrega tu happy hour a Small Bites',
    'Happy hour': 'Happy hour', 'Daily special': 'Especial del día', 'Small Bite': 'Small Bite',
    'On now': 'Ahora mismo',
    'Later today': 'Más tarde hoy', 'Coming up': 'Próximamente', 'Tomorrow': 'Mañana', 'All day': 'Todo el día', 'Show fewer': 'Ver menos', 'See all {n} specials': 'Ver los {n} especiales',
    'Nothing on right now. Here’s what’s later.': 'Nada en este momento. Esto es lo que viene más tarde.', 'No more specials today. Here’s what’s coming up.': 'No hay más especiales hoy. Esto es lo que viene.',
    'On now. No app needed, just ask for it.': 'Ahora mismo. No necesitas la app, solo pídelo.',
    'No app needed, just ask for it.': 'No necesitas la app, solo pídelo.',
    'Example: this is how a happy hour or special looks in the app.': 'Ejemplo: así se ve un happy hour o especial en la app.', 'Add yours': 'Agrega el tuyo',
    'Happy hours and daily specials around town. The ones on right now come first.': 'Happy hours y especiales del día por la ciudad. Los que están ahora salen primero.',
    'Your bar here': 'Tu bar aquí', 'Your restaurant here': 'Tu restaurante aquí', 'Your café here': 'Tu café aquí',
    '$5 draft pints': 'Pintas de barril a $5', 'Half-price appetizers': 'Aperitivos a mitad de precio', 'Soup + half sandwich, $10': 'Sopa + medio sándwich, $10',
    'Taco Tuesday: $3 tacos': 'Martes de tacos: tacos a $3', 'Free cookie with any coffee': 'Galleta gratis con cualquier café',
    'At the bar only.': 'Solo en la barra.',
    'Coming soon': 'Muy pronto', 'Little deals from downtown, just for showing the app.': 'Pequeñas ofertas del centro, solo por mostrar la app.',
    'Own a business? Offer a Small Bite': '¿Tienes un negocio? Ofrece un Small Bite',
    'Tap at the counter': 'Tócalo en el mostrador', 'See the details': 'Ver los detalles',
    'Every day': 'Todos los días', 'Weekdays': 'Entre semana', 'Weekends': 'Fines de semana',
    'Sun': 'Dom', 'Mon': 'Lun', 'Tue': 'Mar', 'Wed': 'Mié', 'Thu': 'Jue', 'Fri': 'Vie', 'Sat': 'Sáb',
    'NYE': 'FIN DE AÑO', 'Restaurant Week': 'Semana de Restaurantes', 'Dinner': 'Cena', 'Prix fixe': 'Menú fijo', 'Party': 'Fiesta', 'Live music': 'Música en vivo', 'Midnight toast': 'Brindis de medianoche', 'Family-friendly': 'Para familias', 'Brunch': 'Brunch', 'Lunch': 'Almuerzo', 'Takeout': 'Para llevar',
    'Vegetarian options': 'Opciones vegetarianas', 'Vegan options': 'Opciones veganas', 'Gluten-free options': 'Opciones sin gluten', 'Reservations required': 'Se requiere reservación', 'Reservations recommended': 'Se recomienda reservar', 'Walk-ins welcome': 'Sin reservación, bienvenidos',
    'All menus on the Restaurant Week site': 'Todos los menús en el sitio de la Semana de Restaurantes', 'The official site': 'El sitio oficial',
    'Examples: how yours could look': 'Ejemplos: así podría verse el tuyo',
    'Tickets': 'Boletos', 'Book': 'Reservar', 'Menu': 'Menú', 'See the place': 'Ver el lugar', 'Own a downtown spot?': '¿Tienes un negocio en el centro?', "Add your New Year's Eve plans": 'Agrega tus planes de Fin de Año', "New Year's Eve downtown": 'Fin de Año en el centro', 'Hosting a dinner, a party, live music or a midnight toast? Add it to Little Apple so people can find it.': '¿Tienes una cena, una fiesta, música en vivo o un brindis a la medianoche? Agrégalo a Little Apple para que la gente lo encuentre.', 'See the plans': 'Ver los planes', "New Year's Eve": 'Fin de Año', 'Add your Restaurant Week menu': 'Agrega tu menú de la Semana de Restaurantes',
    "The first New Year's Eve plans are on their way.": 'Los primeros planes de Fin de Año ya vienen.', 'The first Restaurant Week menus are on their way.': 'Los primeros menús de la Semana de Restaurantes ya vienen.', "Little Apple isn't the organizer of Easton Restaurant Week.": 'Little Apple no organiza la Semana de Restaurantes de Easton.',
    'Dinners, parties, live music and a toast at midnight, all around downtown.': 'Cenas, fiestas, música en vivo y un brindis a medianoche, por todo el centro.', 'Fixed-price menus at downtown restaurants, all week long.': 'Menús a precio fijo en restaurantes del centro, toda la semana.',
    'Good now': 'Vale ahora', 'until': 'hasta', 'from': 'desde', 'Later today': 'Más tarde hoy', 'Starts': 'Empieza',
    'Good from': 'Vale desde', 'today': 'hoy', 'Swipe for all three.': 'Desliza para ver los tres.', 'through': 'hasta el',
    'Show this screen at the counter': 'Muestra esta pantalla en el mostrador',
    'Used today. Come back tomorrow for another.': 'Ya lo usaste hoy. Vuelve mañana por otro.',
    'You used this one already. Thanks for coming by!': 'Ya usaste este. ¡Gracias por venir!',
    "This week's takeovers": 'Los takeovers de esta semana', 'with': 'con', 'Kept free by': 'Gratis gracias a', 'Own a slice': 'Sé dueño de un pedazo',
    'Little Apple is free for Easton and visitors. Own a slice of the apple and help keep it that way': 'Little Apple es gratis para Easton y sus visitantes. Sé dueño de un pedazo de la manzana y ayúdanos a que siga así',
    "Listings are free and always will be. Takeovers are the one spot on Little Apple Easton you can book: four businesses each week, an artist each month, extra vendor spots when the holidays roll in, and sponsors who own a slice of the apple. Every takeover is labeled, so people always know what they're looking at.":
      'Los anuncios son gratis y siempre lo serán. Las promociones son el único espacio de Little Apple Easton que se puede reservar: cuatro negocios cada semana, un artista cada mes, espacios extra para vendedores cuando llegan las fiestas y patrocinadores dueños de un pedazo de la manzana. Cada promoción está marcada, así la gente siempre sabe lo que está viendo.',
    'Business · 4 spots a week': 'Negocio · 4 espacios por semana', 'Four businesses share the spotlight each week, Monday to Sunday.': 'Cuatro negocios comparten el foco cada semana, de lunes a domingo.',
    'Your sign on Today, lit in neon': 'Tu letrero en Hoy, encendido en neón', 'Presenting sponsors · 3 tiers': 'Patrocinadores · 3 niveles',
    'Own a slice of the apple and help keep the app free for Easton and visitors.': 'Sé dueño de un pedazo de la manzana y ayuda a que la app siga gratis para Easton y sus visitantes.',
    'Whole Apple': 'La Manzana Entera', 'Slice': 'Pedazo', 'Seed': 'Semilla', '1 at a time': '1 a la vez', 'up to': 'hasta', 'everyone welcome': 'todos bienvenidos', '· per month': '· por mes',
    '"Presented by" you, alone, under the Little Apple sign on Today, every visit. Top of the thank-you list. A link to your listing or site.': '"Presentado por" ti, solo tú, debajo del letrero de Little Apple en Hoy, en cada visita. Primero en la lista de agradecimientos. Un enlace a tu anuncio o tu sitio.',
    'Your name right under the sign with the other Slices ("with you · and you"), linked. On the thank-you list.': 'Tu nombre justo debajo del letrero con los demás Pedazos ("con ustedes · y ustedes"), con enlace. En la lista de agradecimientos.',
    'Your name on the "Kept free by" thank-you list at the foot of Today. People, families and shops all welcome.': 'Tu nombre en la lista "Gratis gracias a" al pie de Hoy. Personas, familias y tiendas, todos bienvenidos.',
    'Own a slice (sponsor)': 'Un pedazo (patrocinio)', 'Which slice': 'Qué pedazo', 'Billed monthly. We confirm the details when we reply.': 'Se cobra cada mes. Confirmamos los detalles al responder.',
    'Booked up': 'Lleno', 'Slices open.': 'Pedazos libres.', 'All Slices taken. Ask to be next.': 'Todos los Pedazos están tomados. Pide ser el siguiente.',
    'Where does sponsor money go?': '¿A dónde va el dinero de los patrocinadores?',
    'Into keeping Little Apple free: hosting, the live feeds, and the time it takes to keep every listing right. Sponsors never pay for placement in the directory, the map or the guides.': 'A mantener Little Apple gratis: el hosting, los datos en vivo y el tiempo que toma mantener cada anuncio al día. Los patrocinadores nunca pagan por aparecer en el directorio, el mapa o las guías.',
    'Example: this is how a Small Bite looks at the counter.': 'Ejemplo: así se ve un Small Bite en el mostrador.', 'Offer one': 'Ofrece uno',
    'Your shop here': 'Tu tienda aquí', '10% off your order': '10% de descuento en tu compra', 'Show the app at the counter.': 'Muestra la app en el mostrador.', 'Free gift wrap': 'Envoltura de regalo gratis',
    'Your Business Here': 'Tu Negocio Aquí', 'Your offer or news, in your words, for a whole week.': 'Tu oferta o noticia, en tus palabras, por toda una semana.',
    '4 spots available a week. Get listed today.': '4 espacios por semana. Anúnciate hoy.',
    'New day plans every month. $20 secures your business a spot (limited availability).': 'Planes nuevos cada mes. Con $20 tu negocio asegura un lugar (espacios limitados).',
    'Nominate your favorite spot and show them some love': 'Nomina tu lugar favorito y muéstrale cariño', 'Paid spot': 'Espacio pagado',
    'Five ways in': 'Cinco maneras de entrar', 'Business · limited spots': 'Negocio · espacios limitados', 'Day plan spot': 'Espacio en un plan',
    "Our ready-made days (date night, kids' day, rainy afternoons and more) change every month. Secure your business a stop in one.": 'Nuestros días ya planeados (cita, día con niños, tardes de lluvia y más) cambian cada mes. Asegura una parada para tu negocio en uno.',
    'Your business as a stop in a day plan, all month': 'Tu negocio como parada en un plan, todo el mes', "On the plan's map and in its postcard": 'En el mapa del plan y en su postal', 'A Paid spot tag, so people know': 'Una etiqueta de Espacio pagado, para que la gente sepa',
    'Limited spots each month.': 'Espacios limitados cada mes.', 'Which kind of day would you fit? (date night, kids, rainy day…)': '¿En qué tipo de día encajas? (cita, niños, día de lluvia…)',
    "The featured business and the regular directory can't be bought. Paid stops in a day plan carry a Paid spot tag.": 'El negocio destacado y el directorio normal no se pueden comprar. Las paradas pagadas en un plan llevan la etiqueta Espacio pagado.',
    'Nominate your favorite spot.': 'Nomina tu lugar favorito.', "Show them some love. Tell us the downtown place you'd send everyone to, and why.": 'Muéstrale cariño. Cuéntanos a qué lugar del centro mandarías a todos, y por qué.',
    "The featured business is picked by hand and can't be bought. Your nominations help us choose who's next.": 'El negocio destacado se elige a mano y no se puede comprar. Tus nominaciones nos ayudan a elegir al siguiente.',
    'Your favorite spot': 'Tu lugar favorito', 'The spot': 'El lugar', 'A café, shop, bar, studio, anywhere downtown.': 'Un café, tienda, bar, estudio, cualquier lugar del centro.',
    'Why do you love it?': '¿Por qué te encanta?', 'The dish, the people, the feeling. A sentence or two is plenty.': 'El plato, la gente, el ambiente. Una o dos frases bastan.',
    'About you (optional)': 'Sobre ti (opcional)', "Only if you'd like to hear when your pick gets featured. We never share it.": 'Solo si quieres saber cuando destaquemos tu lugar. Nunca lo compartimos.',
    'Send my nomination': 'Enviar mi nominación', 'Thanks for the love.': 'Gracias por el cariño.', "We read every nomination. If your pick gets featured, you'll see it on the front of the app.": 'Leemos cada nominación. Si destacamos tu lugar, lo verás en la portada de la app.',
    'Nominate another': 'Nominar otro',
    'Featured': 'Destacado',
    'All 4 spots taken this week. Book yours for an upcoming week.': 'Los 4 espacios de esta semana están tomados. Reserva el tuyo para otra semana.',
    'Own a little slice of the apple and help keep this app free for Easton + friends': 'Ten tu pedacito de la manzana y ayuda a que esta app siga gratis para Easton y sus amigos',
    'Special thanks to our sponsors': 'Gracias especiales a nuestros patrocinadores', 'The Whole Apple': 'La Manzana Entera', 'Slices': 'Pedazos', 'Seeds': 'Semillas', 'YOU!': '¡TÚ!',
    "New here?": "¿Primera vez aquí?",
    "Let us show you around. It takes about 30 seconds.": "Te mostramos todo. Toma unos 30 segundos.",
    "Show me around": "Muéstrame",
    "Skip": "Saltar",
    "Back": "Atrás",
    "Start": "Empezar",
    "Next": "Siguiente",
    "Let's go": "¡Vamos!",
    "New here? Take the tour": "¿Primera vez aquí? Haz el recorrido",
    "Welcome to Little Apple": "Bienvenido a Little Apple",
    "Here's a quick look around. It takes about 30 seconds.": "Un recorrido rápido. Toma unos 30 segundos.",
    "Today's events at a glance. Tap one for the time, the place and directions.": "Los eventos de hoy de un vistazo. Toca uno para ver la hora, el lugar y cómo llegar.",
    "Turn on the radio": "Prende la radio",
    "WJRH 104.9, live from Lafayette College. It keeps playing while you look around.": "WJRH 104.9, en vivo desde Lafayette College. Sigue sonando mientras exploras.",
    "Local businesses in the spotlight this week. Tap a card to see who they are.": "Negocios locales destacados esta semana. Toca una tarjeta para conocerlos.",
    "Little deals for showing the app at the counter. Open one when you get there.": "Pequeñas ofertas por mostrar la app en el mostrador. Abre una cuando llegues.",
    "Make a postcard of your plans or a Polaroid of your day, and share it.": "Haz una postal de tus planes o una Polaroid de tu día, y compártela.",
    "Find your way": "Encuentra tu camino",
    "Events has the whole calendar. Map shows what is near you. Town lists shops, food and services. Day/Night has ready-made plans.": "Eventos tiene todo el calendario. Mapa muestra lo que tienes cerca. Ciudad tiene tiendas, comida y servicios. Día/Noche tiene planes listos.",
    "My Plan": "Mi plan",
    "Save events with the + and they wait for you here.": "Guarda eventos con el + y te esperan aquí.",
    "En español": "En español",
    "Tap ES to read the app in Spanish.": "Toca ES para leer la app en español.",
    "That's the tour": "Ese fue el recorrido",
    "Go find the good stuff.": "Ve a buscar lo bueno.",
    'Take the tour': 'Haz el recorrido',
    'Tom Smaldone’s Chalkborgs are taking over Little Apple.': 'Los Chalkborgs de Tom Smaldone toman Little Apple.',
    'Meet the Chalkborgs': 'Conoce a los Chalkborgs',
    'His website': 'Su sitio web',
    "Your stop": "Tu parada",
    "Add another time": "Agregar otra hora",
    "On your plan": "En tu plan",
    "Remove": "Quitar",
    "Add a stop to your plan": "Agrega una parada a tu plan",
    "Day": "Día",
    "Time": "Hora",
    "Save the stop": "Guardar la parada",
    "Cancel": "Cancelar",
    "Closed that day": "Cerrado ese día",
    "they may be closed then": "puede que esté cerrado a esa hora",
    "Nothing saved yet. Tap any event and “Add to my plan.” Or open any business, pick a day and a time, and add it as a stop. Your plan stays on this phone.": "Todavía no hay nada. Toca un evento y “Agregar a mi plan.” O abre un negocio, elige un día y una hora, y agrégalo como parada. Tu plan se queda en este teléfono.",
    "Add a business: open it, then “Add to my plan.”": "Para agregar un negocio: ábrelo y toca “Agregar a mi plan.”",
    "Tomorrow": "Mañana",
    "Comment box": "Buzón de comentarios",
    "Got a comment for management?": "¿Tienes un comentario para la gerencia?",
    "Fill out a card, drop it in the box and get a token for your trouble.": "Llena una tarjeta, échala en el buzón y llévate una ficha por la molestia.",
    "Tokens": "Fichas",
    "Fill out a card": "Llena una tarjeta",
    "Comment card": "Tarjeta de comentarios",
    "How was your time downtown?": "¿Qué tal tu rato en el centro?",
    "Comments, compliments, concerns:": "Comentarios, cumplidos, quejas:",
    "more benches. the tacos. that one great dog on Northampton St.": "más bancas. los tacos. ese perro buenísimo de Northampton St.",
    "Would you like a manager to contact you?": "¿Quieres que un gerente se comunique contigo?",
    "Yes": "Sí",
    "No": "No",
    "I’ll wait by the phone": "Esperaré junto al teléfono",
    "Drop it in the box": "Échala en el buzón",
    "Management is a very busy pigeon. Nothing you write leaves your phone.": "La gerencia es una paloma muy ocupada. Lo que escribes no sale de tu teléfono.",
    "Write something first. Even just “nice.”": "Escribe algo primero. Aunque sea “bonito”.",
    "Thanks for the suggestion.": "Gracias por la sugerencia.",
    "Your suggestion is headed to management.": "Tu sugerencia va camino a la gerencia.",
    "Estimated response time: any day now.": "Tiempo estimado de respuesta: cualquier día de estos.",
    "In the meantime, here’s a token.": "Mientras tanto, aquí tienes una ficha.",
    "A Little Apple Easton token": "Una ficha de Little Apple Easton",
    "GOOD FOR ONE": "VALE POR UNA",
    "Your first token. Start a collection.": "Tu primera ficha. Empieza tu colección.",
    "tokens. Look at you, collecting.": "fichas. Mírate, coleccionando.",
    "Another card": "Otra tarjeta",
    "Keep it": "Me la quedo",
    "Easton loves you.": "Easton te quiere.",
    "Centre Square saved you a spot.": "Centre Square te guardó un lugar.",
    "You make downtown better just by showing up.": "Haces mejor el centro con solo aparecer.",
    "Both rivers agree: you’re the best part of the confluence.": "Los dos ríos están de acuerdo: eres lo mejor de la confluencia.",
    "You belong here.": "Este es tu lugar.",
    "The Little Apple is better with you in it.": "La Little Apple es mejor contigo.",
    "Even the pigeons in Centre Square think you’re doing great.": "Hasta las palomas de Centre Square creen que lo estás haciendo genial.",
    "You’re a whole apple.": "Eres una manzana entera.",
    "Somebody on Northampton Street is glad you’re here.": "Alguien en Northampton Street se alegra de que estés aquí.",
    "Your parking karma is excellent today.": "Tu karma para estacionar está excelente hoy.",
    "You’re as sweet as a farmers’ market peach.": "Eres tan dulce como un durazno del mercado.",
    "Easton’s proud of you. It just doesn’t say it enough.": "Easton está orgulloso de ti. Solo que no lo dice lo suficiente.",
    "You’d look great on a mural.": "Te verías genial en un mural.",
    "Your table’s ready.": "Tu mesa está lista.",
    "The good stuff is headed your way.": "Lo bueno viene en camino.",
    "You’re somebody’s favorite regular.": "Eres el cliente favorito de alguien.",
    'COMMENTS · SUGGESTIONS': 'COMENTARIOS · SUGERENCIAS', 'COMMENTS': 'COMENTARIOS',
    'Your email or phone': 'Tu correo o teléfono', 'so management can reach you': 'para que la gerencia te contacte',
    'Every card goes to management: Martha, who made this app. She reads them all.': 'Cada tarjeta va a la gerencia: Martha, quien hizo esta app. Las lee todas.',
    '· one time': '· una sola vez', 'one time': 'una sola vez', 'Consider a one-time $25 donation to keep this app free and available to Easton + friends.': 'Considera una donación única de $25 para que esta app siga gratis y disponible para Easton y amigos.',
    'your company name?': '¿el nombre de tu empresa?', 'your company name': 'el nombre de tu empresa',
    'Logo': 'Logo', 'Optional. A square one looks best.': 'Opcional. Uno cuadrado se ve mejor.', 'Make me a free branded Polaroid frame with my logo. Visitors use it when they make a Polaroid at my spot.': 'Háganme un marco Polaroid gratis con mi logo. Los visitantes lo usan cuando hacen una Polaroid en mi local.', 'Photos, up to 3': 'Fotos, hasta 3', 'Optional. Your storefront, your work, your space or your face. The first one leads your listing.': 'Opcional. Tu fachada, tu trabajo, tu espacio o tu cara. La primera encabeza tu ficha.', 'Fill out the form below. Add your logo and up to 3 photos if you have good ones.': 'Llena el formulario de abajo. Agrega tu logo y hasta 3 fotos si tienes buenas.',
    "Pick your week": "Elige tu semana",
    "Get a spot": "Consigue un espacio",
    "Become a Seed": "Hazte Semilla",
    "Book this week": "Reservar esta semana",
    "You pick the day plan at checkout. Cancel any time.": "Eliges el plan del día al pagar. Cancela cuando quieras.",
    "Paid. Your week is booked.": "Pagado. Tu semana está reservada.",
    "Paid. You're in a day plan.": "Pagado. Estás en un plan del día.",
    "Thank you. You're a Seed.": "Gracias. Eres una Semilla.",
    "We'll add your business as a stop in the day plan you picked, and keep it there every month you stay. Stripe emailed your receipt.": "Agregaremos tu negocio como parada en el plan del día que elegiste, y ahí se queda cada mes que sigas. Stripe te envió el recibo por correo.",
    "Stripe emailed your receipt. We'll reach out if we need anything, like your logo or a photo.": "Stripe te envió el recibo por correo. Te escribiremos si necesitamos algo, como tu logo o una foto.",
    "Your name goes on the “Kept free by” list at the bottom of Today within a day or so. You're helping keep Little Apple free for Easton.": "Tu nombre aparecerá en la lista “Gratis gracias a” al pie de Hoy en un día o así. Ayudas a que Little Apple siga gratis para Easton.",
    'That week just filled up. Pick another one.': 'Esa semana se acaba de llenar. Elige otra.',
    "Get in touch": "Escríbenos",
    "Get a Slice": "Consigue un Pedazo", "Get a Slice for the year": "Consigue un Pedazo por el año", "1 month": "1 mes", "Whole year": "Todo el año", "How long": "Por cuánto tiempo", " · for the whole year": " · por todo el año", "By the month or for the whole year. We confirm the details when we reply.": "Por mes o por todo el año. Confirmamos los detalles cuando respondamos.",
    "Which tier": "Qué nivel",
    "All the Slices just filled up. Ask to be next below.": "Los Pedazos se acaban de llenar. Pide ser el siguiente abajo.",
    "Week takeovers, day plan spots, Slices and Seeds don't need a request. Book and pay for those right up above. This form is for artist months, holiday vendors and the Whole Apple.": "Las semanas destacadas, los espacios en planes del día, los Pedazos y las Semillas no necesitan solicitud. Resérvalos y págalos aquí arriba. Este formulario es para meses de artista, vendedores de temporada y La Manzana Entera.",
    "Week takeovers, day plan spots, Slices and Seeds: right on this page, by card, through Stripe. You get a receipt by email. For artist months, holiday vendors and the Whole Apple, you don't pay to ask. We read every request, and if it's a fit you get an invoice. The spot is yours once it's paid.": "Semanas destacadas, espacios en planes del día, Pedazos y Semillas: aquí mismo, con tarjeta, a través de Stripe. Recibes el recibo por correo. Para meses de artista, vendedores de temporada y La Manzana Entera, no pagas por preguntar. Leemos cada solicitud y, si encaja, te enviamos una factura. El espacio es tuyo una vez pagado.",
    "Paid. You own a Slice.": "Pagado. Tienes un Pedazo.",
    "Your name goes right under the Little Apple sign with the other Slices within a day or so. Stripe emailed your receipt. Thank you for keeping the app free.": "Tu nombre aparecerá justo debajo del letrero de Little Apple con los otros Pedazos en un día o así. Stripe te envió el recibo por correo. Gracias por mantener la app gratis.",
    'Want more attention?': '¿Quieres más atención?',
    "Near me": "Cerca de mí",
    "min walk": "min a pie",
    "from you": "de ti",
    "Call": "Llamar",
    "Add to calendar": "Añadir al calendario",
    "Show where I am": "Mostrar dónde estoy",
    "You are here": "Estás aquí",
    "Finding where you are…": "Buscando dónde estás…",
    "Location is off for Little Apple. To sort by distance, turn it on in your phone's settings for this browser, then tap Near me again.": "La ubicación está apagada para Little Apple. Para ordenar por distancia, actívala en los ajustes de tu teléfono para este navegador y toca Cerca de mí otra vez.",
    "This phone couldn't find where you are just now. Try again in a moment.": "Este teléfono no pudo encontrar dónde estás. Inténtalo de nuevo en un momento.",
    "You're a ways from downtown, so these are sorted by distance without walking times.": "Estás lejos del centro, así que están ordenados por distancia sin tiempos a pie.",
    "Location is off for Little Apple. Turn it on in your phone's settings for this browser, then tap the button again.": "La ubicación está apagada para Little Apple. Actívala en los ajustes de tu teléfono para este navegador y toca el botón otra vez.",
    "You're outside downtown Easton, so the map stays here.": "Estás fuera del centro de Easton, así que el mapa se queda aquí.",
    "City Hall": "Ayuntamiento",
    "Public meetings: City Council, boards and commissions. Open to everyone, mostly at City Hall, 123 S. 3rd St.": "Reuniones públicas: el Concejo Municipal, juntas y comisiones. Abiertas a todos, casi siempre en el Ayuntamiento, 123 S. 3rd St.",
    "A public meeting from the City of Easton's calendar, open to everyone. The agenda, and the live stream for City Council, are on the city's page.": "Una reunión pública del calendario de la Ciudad de Easton, abierta a todos. La agenda, y la transmisión en vivo del Concejo Municipal, están en la página de la ciudad.",
    'Get listed on Little Apple': 'Aparece en Little Apple', 'Own a business or make things?': '¿Tienes un negocio o creas cosas?',
    'Get on Little Apple, free. Shops, restaurants, bars, artists, events and deals.': 'Aparece en Little Apple gratis. Tiendas, restaurantes, bares, artistas, eventos y ofertas.',
    'Get listed free': 'Aparece gratis', 'Not now': 'Ahora no', 'Or add a deal to Small Bites': 'O agrega una oferta a Small Bites',
    'Gifts': 'Regalos', 'Holiday Gifts': 'Regalos de temporada', 'Gift ideas': 'Ideas para regalar', 'Holiday offer': 'Oferta de temporada',
    'See the shop': 'Ver la tienda', 'Shop online': 'Comprar en línea',
    'Holiday gift ideas from downtown Easton, and a little something for shopping local': 'Ideas para regalar del centro de Easton, y un detalle por comprar local',
    'The first gift ideas are on their way.': 'Las primeras ideas para regalar ya vienen en camino.',
    'Own a shop or make things?': '¿Tienes una tienda o haces cosas?', 'Get your gift ideas in here': 'Pon aquí tus ideas para regalar',
    '{n} spots left this season': 'Quedan {n} espacios esta temporada',
    'Open first tomorrow': 'Lo primero que abre mañana', 'Opens': 'Abre',
    'Latest from': 'Lo último de', 'Follow': 'Sigue a', 'on Instagram': 'en Instagram', 'See the listing →': 'Ver el anuncio →',
    // listings sent in through Get Listed (December 2026)
    'Turkish café': 'Café turco', 'Tattoo & piercing': 'Tatuajes y perforaciones', 'Stationery designer': 'Diseñadora de papelería',
    'Mobile creative workshop facilitator': 'Facilitadora de talleres creativos a domicilio', 'Hire': 'Contratar',
    'Group fitness': 'Ejercicio en grupo', 'Personal training': 'Entrenamiento personal', 'Massage therapy': 'Masajes terapéuticos', 'Workshops': 'Talleres', 'Special events': 'Eventos especiales',
    'This uniquely Turkish cafe offers traditional drinks, a cozy atmosphere and perfect post-date hours, with an expanded food menu coming soon!':
      'Un café turco único, con bebidas tradicionales, un ambiente acogedor y el horario perfecto para después de una cita. ¡Pronto con un menú de comida más amplio!',
    '5th Layer Studios is a tattoo and piercing studio founded in January 2019, in beautiful historic downtown Easton.':
      '5th Layer Studios es un estudio de tatuajes y perforaciones fundado en enero de 2019, en el bello centro histórico de Easton.',
    'Flexible memberships, corporate and group discounts, no joining fee, no contracts, no nonsense. Just fitness, fun and community. Sundays are for special events and workshops.':
      'Membresías flexibles, descuentos para empresas y grupos, sin cuota de inscripción, sin contratos, sin complicaciones. Solo ejercicio, diversión y comunidad. Los domingos son para eventos especiales y talleres.',
    'I specialize in wedding stationery: invitations, save the dates, signage and more. I also design stationery for corporate events and fundraisers!':
      'Me especializo en papelería de bodas: invitaciones, "save the dates", letreros y más. ¡También diseño papelería para eventos de empresa y recaudaciones de fondos!',
    'Custom design work starting at $500.': 'Diseños a la medida desde $500.',
    'I bring recess back to grownups! Through The Playground Collective, I offer mobile creative and recreational experiences featuring arts and crafts, nostalgic toys, classic childhood games and imaginative play.':
      '¡Les devuelvo el recreo a los adultos! Con The Playground Collective ofrezco experiencias creativas y recreativas a domicilio, con manualidades, juguetes de antes, juegos clásicos de la niñez y juego imaginativo.',
    'Tickets average $35, or a flat fee for private events beginning at $250.': 'Las entradas cuestan unos $35, o una tarifa fija para eventos privados desde $250.',
    'A hot band! Free beer! A gender-queer wiseass! An exciting concert with a swinging horn section!': '¡Una banda que quema! ¡Cerveza gratis! ¡Una persona de género queer con mucha chispa! ¡Un concierto emocionante con una sección de vientos que se mueve!',
  };

  /* ---------- dates and times ---------- */
  const DAY = { mon: 'lun', tue: 'mar', wed: 'mié', thu: 'jue', fri: 'vie', sat: 'sáb', sun: 'dom' };
  const MON = { jan: 'ene', feb: 'feb', mar: 'mar', apr: 'abr', may: 'may', jun: 'jun', jul: 'jul', aug: 'ago', sep: 'sep', oct: 'oct', nov: 'nov', dec: 'dic' };
  const MONTH = { january: 'enero', february: 'febrero', march: 'marzo', april: 'abril', may: 'mayo', june: 'junio', july: 'julio', august: 'agosto', september: 'septiembre', october: 'octubre', november: 'noviembre', december: 'diciembre' };
  const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
  const D = '(Mon|Tue|Wed|Thu|Fri|Sat|Sun)', M = '(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)';
  const TIME = '(?:\\d{1,2}(?::\\d\\d)?(?: ?(?:AM|PM))?|noon|late)';
  const times = s => s.replace(/\b(\d{1,2}(?::\d\d)?) ?AM\b/g, '$1\u00a0a.m.').replace(/\b(\d{1,2}(?::\d\d)?) ?PM\b/g, '$1\u00a0p.m.').replace(/\bnoon\b/g, 'mediodía').replace(/–late\b/g, ' en adelante');
  const day = d => DAY[d.toLowerCase()], mon = m => MON[m.toLowerCase()];
  const date = (d, m, n, y) => `${d ? cap(day(d)) + ' ' : ''}${n} ${mon(m)}${y ? ' ' + y : ''}`;
  const P = [
    [new RegExp(`^${D},? ${M} (\\d{1,2})(?:, (\\d{4}))?$`, 'i'), (_, d, m, n, y) => date(d, m, n, y)],
    [new RegExp(`^${M} (\\d{1,2})(?:, (\\d{4}))?$`, 'i'), (_, m, n, y) => date(null, m, n, y)],
    [new RegExp(`^${M} (\\d{1,2}) to ${M} (\\d{1,2})$`, 'i'), (_, m1, n1, m2, n2) => `del ${n1} ${mon(m1)} al ${n2} ${mon(m2)}`],
    [new RegExp(`^, ${M} (\\d{1,2}) to ${M} (\\d{1,2}):$`, 'i'), (_, m1, n1, m2, n2) => `, del ${n1} ${mon(m1)} al ${n2} ${mon(m2)}:`],
    [new RegExp(`^${M} (\\d{1,2})–${M} (\\d{1,2})$`, 'i'), (_, m1, n1, m2, n2) => `${n1} ${mon(m1)}–${n2} ${mon(m2)}`],
    [new RegExp(`^${D}–${D}$`, 'i'), (_, a, b) => `${day(a)}–${day(b)}`],
    [/^Week of (.+)$/i, (_, x) => 'Semana del ' + tr(x)],
    [/^(January|February|March|April|May|June|July|August|September|October|November|December)(?: (\d{4}))?$/i, (_, m, y) => cap(MONTH[m.toLowerCase()]) + (y ? ' ' + y : '')],
    [/^(January|February|March|April|May|June|July|August|September|October|November|December)'s artist takeover$/i, (_, m) => `Artista invitado de ${MONTH[m.toLowerCase()]}`],
    [/^(Today|Tomorrow)(, | · )(.+)$/i, (_, w, sep, x) => (/^today$/i.test(w) ? 'Hoy' : 'Mañana') + sep + tr(x)],
    [new RegExp(`^${TIME}(?:–${TIME})?$`, 'i'), s => times(s)],
    [new RegExp(`^${D}(?:–${D})?:? ${TIME}(?:–${TIME})?$`, 'i'), s => times(s.replace(new RegExp(D, 'gi'), d => day(d)))],
    [/^till (.+)$/i, (_, x) => 'hasta ' + times(x)],
    [/^Open till (.+) · check holiday hours$/i, (_, x) => 'Abierto hasta las ' + times(x) + ' · confirma el horario festivo'],
    [/^Opens (.+) · check holiday hours$/i, (_, x) => 'Abre a las ' + times(x) + ' · confirma el horario festivo'],
    [/^Open till (.+)$/i, (_, x) => 'Abierto hasta las ' + times(x)],
    [/^Opens (.+)$/i, (_, x) => 'Abre a las ' + times(x)],
    [/^Sunset at (.+)$/i, (_, x) => 'Se pone el sol a las ' + times(x)],
    [/^Sun's up at (.+)$/i, (_, x) => 'Sale el sol a las ' + times(x)],
    [/^Sun's up tomorrow at (.+)$/i, (_, x) => 'Mañana sale el sol a las ' + times(x)],
    [/^(↑|↓) (.+)$/, (_, a, x) => a + ' ' + times(x)],
    [/^(↗|↘|→) (rising|falling|steady)$/i, (_, a, w) => a + ' ' + ES[w.toLowerCase()]],
    [/^(\d+) ft below flood stage$/i, (_, n) => `${n} pies bajo el nivel de inundación`],
    [/^([\d,]+) cubic ft a second$/i, (_, n) => `${n} pies cúbicos por segundo`],
    [/^High (-?\d+)°$/i, (_, n) => `Máx. ${n}°`], [/^low (-?\d+)°$/i, (_, n) => `mín. ${n}°`],
    [/^(\d+)% chance of rain$/i, (_, n) => `${n}% de probabilidad de lluvia`],
    [/^(\d+) stops?$/i, (_, n) => `${n} ${n === '1' ? 'parada' : 'paradas'}`],
    [/^(\d+) spots?$/i, (_, n) => `${n} espacios`],
    [/^(\d+) of (\d+)$/, (_, a, b) => `${a} de ${b}`],
    [/^Taken until (.+)\. Ask to be next\.$/i, (_, x) => `Tomado hasta el ${tr(x)}. Pide ser el próximo.`],
    [/^@(\S+) on Instagram$/i, (_, h) => `@${h} en Instagram`],
    [/^Their links: (.+)$/i, (_, x) => `Sus enlaces: ${x}`],
    [/^\. (.+), is this you\?$/, (_, n) => `. ${n}, ¿eres tú?`],
    [/^Your Polaroid: (.+)$/, (_, n) => `Tu Polaroid: ${n}`],
    [/^Available for hire(?:\. (.+))?$/, (_, r) => 'Disponible para contratar' + (r ? '. ' + tr(r) : '')],
    [/^(.+) logo$/, (_, n) => `Logo de ${n}`],
    [/^Artwork by (.+)$/, (_, n) => `Obra de ${n}`],
    [/^See it on (.+)$/, (_, n) => `Míralo en ${n}`],
    [/^From the (.+) calendar\. Details(, tickets)? and anything else you need are on their page\.$/, (_, n, tk) => `Del calendario de ${n}. Los detalles${tk ? ', los boletos' : ''} y todo lo demás están en su página.`],
    [/^Takeover by (.+)$/, (_, n) => `Promoción de ${n}`],
    [/^…and (\d+) more$/, (_, n) => `…y ${n} más`],
    [new RegExp(`^${M} (\\d{1,2}) to ${M} (\\d{1,2}), the app gets its own Gifts tab, and every vendor gets a spot on it: a photo, gift ideas with prices, and your holiday offer\\. We push Christmas in these parts\\.$`, 'i'),
      (_, m1, n1, m2, n2) => `Del ${n1} ${mon(m1)} al ${n2} ${mon(m2)}, la app tiene su propia pestaña de Regalos, y cada vendedor tiene su espacio: una foto, ideas para regalar con precios y tu oferta de temporada. Por aquí la Navidad se celebra en grande.`],
  ];

  const LOWER = {};
  for (const k in ES) LOWER[k.toLowerCase()] = ES[k];
  const isUpper = s => /[A-Z]/.test(s) && s === s.toUpperCase();
  function pattern(s) {
    for (const [re, fn] of P) { const m = s.match(re); if (m) return fn(...m); }
    return null;
  }
  // English text -> Spanish, or the same text when there's no translation (names, outside events)
  function tr(s) {
    if (lang !== 'es' || s == null) return s;
    const str = String(s), norm = str.replace(/[ \t\u00a0]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim();
    if (!norm || !/[A-Za-z]/.test(norm)) return str;
    let out = ES[norm];
    if (out == null) out = pattern(norm);
    if (out == null && LOWER[norm.toLowerCase()] != null) { out = LOWER[norm.toLowerCase()]; if (isUpper(norm)) out = out.toUpperCase(); }
    if (out == null && isUpper(norm)) { const p = pattern(norm.toLowerCase().replace(/\b[a-z]/g, c => c.toUpperCase())); if (p != null) out = p.toUpperCase(); }
    if (out == null && norm.includes(' · ')) {
      const parts = norm.split(' · '), done = parts.map(tr);
      if (done.some((x, i) => x !== parts[i])) out = done.join(' · ');
    }
    if (out == null) return str;
    if (isUpper(norm) && /[a-záéíóúñ]/.test(out)) out = out.toUpperCase();
    const lead = str.match(/^\s*/)[0], trail = str.match(/\s*$/)[0];
    return lead + out + trail;
  }

  /* ---------- swapping the page's text ---------- */
  const ATTRS = ['placeholder', 'aria-label', 'alt', 'title'];
  const WHOLE = 'h1, .lit, .rusted';
  const skip = el => !el || el.closest('script,style,[translate="no"],.notranslate,textarea:not([placeholder])');
  function translateTree(root) {
    if (lang !== 'es' || !root) return;
    if (root.nodeType === 3) { translateText(root); return; }
    if (root.nodeType !== 1 || skip(root)) return;
    // neon headings with a flickering letter inside: translate the whole line, keeping its first flicker
    const heads = root.matches && root.matches(WHOLE) ? [root] : [];
    (root.querySelectorAll ? root.querySelectorAll(WHOLE) : []).forEach(h => heads.push(h));
    heads.forEach(h => {
      if (skip(h) || !h.querySelector('span')) return;
      const key = h.textContent.replace(/\s+/g, ' ').trim(), es = ES[key];
      if (es) h.textContent = es;
    });
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; const list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(translateText);
    const els = root.querySelectorAll ? [root, ...root.querySelectorAll('[placeholder],[aria-label],[alt],[title],option')] : [];
    els.forEach(el => {
      if (skip(el)) return;
      ATTRS.forEach(a => { const v = el.getAttribute && el.getAttribute(a); if (v) { const t = tr(v); if (t !== v) el.setAttribute(a, t); } });
      // options submit their text when they have no value: keep the English value for the form
      if (el.tagName === 'OPTION' && !el.hasAttribute('value')) el.setAttribute('value', el.textContent);
    });
  }
  function translateText(n) {
    const el = n.parentElement; if (skip(el)) return;
    const v = n.nodeValue, t = tr(v);
    if (t !== v) n.nodeValue = t;
  }

  function setLang(l) { try { localStorage.setItem('confluence-lang', l); } catch (e) {} location.reload(); }
  function toggleButton() {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'lang-toggle'; b.setAttribute('translate', 'no');
    b.setAttribute('aria-label', lang === 'es' ? 'Switch to English' : 'Cambiar a español');
    b.innerHTML = lang === 'es' ? '<span>EN</span>' : '<span>ES</span>';
    b.addEventListener('click', () => setLang(lang === 'es' ? 'en' : 'es'));
    return b;
  }

  window.I18N = { lang, t: tr, setLang, toggleButton };

  function start() {
    if (lang === 'es') {
      document.title = tr(document.title);
      translateTree(document.body);
      new MutationObserver(muts => {
        for (const m of muts) {
          if (m.type === 'characterData') translateText(m.target);
          else m.addedNodes.forEach(translateTree);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    }
    // a language switch on every page: in the app's top bar, or at the top of the other pages
    document.querySelectorAll('[data-lang-slot]').forEach(slot => slot.appendChild(toggleButton()));
    const page = document.querySelector('.page');
    if (page && !document.querySelector('.lang-toggle')) {
      const link = page.querySelector('.top > a.link'), b = toggleButton();
      if (link) { const g = document.createElement('span'); g.className = 'top-right'; link.before(g); g.append(b, link); }
      else { b.classList.add('lang-corner'); page.style.position = 'relative'; page.prepend(b); }
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
