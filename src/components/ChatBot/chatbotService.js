// Servicio del chatbot que proporciona respuestas inteligentes sobre Israel Moreno
// Patrones de detección de intención por idioma
const INTENT_PATTERNS = {
  es: {
    greeting: /\b(hola|buenos días|buenas tardes|buenas noches|saludos|hey|que tal|que hay)\b/i,
    farewell: /\b(adiós|hasta luego|hasta la vista|nos vemos|chao|bye|despedida)\b/i,
    thanks: /\b(gracias|muchas gracias|te agradezco|muy amable)\b/i,
    personal: /\b(quién eres|quién es|nombre|edad|dónde vives|dónde está|ubicación|personal|sobre ti|sobre israel)\b/i,
    experience: /\b(experiencia|trabajo|empleo|empresa|puesto|cargo|profesional|laboral|carrera)\b/i,
    skills: /\b(habilidades|skills|tecnologías|lenguajes|frameworks|herramientas|conocimientos|sabe|puede hacer)\b/i,
    projects: /\b(proyectos|trabajos|desarrollos|portfolio|sitios web|aplicaciones|websites)\b/i,
    education: /\b(educación|estudios|formación|universidad|título|grado|certificado)\b/i,
    contact: /\b(contacto|contactar|email|correo|teléfono|linkedin|github|cómo contactar)\b/i,
    availability: /\b(disponible|disponibilidad|freelance|trabajar|colaborar|contratar)\b/i,
    technologies: /\b(react|next|nextjs|next\.js|supabase|laravel|php|javascript|vue|mysql|postgres|postgresql|html|css|tailwind|bootstrap|redsys|git)\b/i,
    ai: /\b(ia|ai|inteligencia artificial|agentes?|multiagente|claude|openai)\b/i,
    methodologies: /\b(metodologías|agile|scrum|kanban|metodología|proceso|enfoque|workflow)\b/i,
    github: /\b(github|git|repositorio|código|source code|repos)\b/i,
    cv: /\b(cv|curriculum|resumé|resume|descargar|pdf)\b/i
  },
  en: {
    greeting: /\b(hello|hi|good morning|good afternoon|good evening|hey|greetings|what's up|how are you)\b/i,
    farewell: /\b(goodbye|bye|see you|farewell|see you later|take care)\b/i,
    thanks: /\b(thank you|thanks|thank you very much|much appreciated|thanks a lot)\b/i,
    personal: /\b(who are you|who is|name|age|where do you live|where is|location|personal|about you|about israel)\b/i,
    experience: /\b(experience|work|job|company|position|role|professional|career)\b/i,
    skills: /\b(skills|technologies|languages|frameworks|tools|knowledge|knows|can do)\b/i,
    projects: /\b(projects|work|developments|portfolio|websites|applications|sites)\b/i,
    education: /\b(education|studies|training|university|degree|certificate)\b/i,
    contact: /\b(contact|email|phone|linkedin|github|how to contact)\b/i,
    availability: /\b(available|availability|freelance|work|collaborate|hire)\b/i,
    technologies: /\b(react|next|nextjs|next\.js|supabase|laravel|php|javascript|vue|mysql|postgres|postgresql|html|css|tailwind|bootstrap|redsys|git)\b/i,
    ai: /\b(ai|artificial intelligence|agents?|multi-agent|claude|openai)\b/i,
    methodologies: /\b(methodologies|agile|scrum|kanban|methodology|process|approach|workflow)\b/i,
    github: /\b(github|git|repository|code|source code|repos)\b/i,
    cv: /\b(cv|curriculum|resume|download|pdf)\b/i
  }
};

export const chatbotService = {
  // Base de conocimiento sobre Israel Moreno (réplica de src/i18n/{es,en}.json)
  knowledgeBase: {
    es: {
      personal: {
        name: "Israel Moreno",
        role: "Desarrollador Full Stack",
        location: "Sevilla",
        summary: "Desarrollador full stack con más de 3 años construyendo y manteniendo en producción webs y plataformas para eventos y clientes de beon. worldwide. Ha desarrollado en solitario y desde cero plataformas de eventos con venta de entradas online y pago con Redsys."
      },

      experience: {
        current: {
          role: "Full Stack Developer",
          company: "beon. worldwide",
          period: "Mayo 2023 - Actualidad",
          location: "Sevilla (Híbrido)",
          responsibilities: [
            "Webs y plataformas para eventos, entretenimiento y clientes corporativos: base de datos, backend, frontend y pagos",
            "Despliegue y mantenimiento en producción: Plesk con Git, Supabase, Cloudflare y Coolify",
            "Integración de la API de OpenAI en flujos de trabajo internos"
          ]
        },
        previous: {
          role: "Programador Web (prácticas)",
          company: "Iwan21",
          period: "Marzo 2020 - Junio 2020",
          location: "Sevilla",
          stack: "PHP, JavaScript y MySQL"
        }
      },

      skills: {
        backend: ["Laravel (PHP)", "Livewire", "REST APIs", "Supabase", "MySQL", "PostgreSQL"],
        frontend: ["React", "Next.js", "Vue.js", "Tailwind CSS", "JavaScript (ES6+)"],
        payments: ["Redsys", "Git", "GitHub", "Plesk", "Cloudflare", "Coolify"],
        ai: ["Claude Code (multiagente)", "API de OpenAI"]
      },

      languages: ["Español: nativo", "Inglés: lectura de documentación técnica"],

      // Flujo de trabajo con agentes de IA
      ai: {
        intro: "Israel usa Claude Code a diario con una arquitectura multiagente:",
        steps: [
          "**Descompone** el trabajo en tareas acotadas antes de delegar nada",
          "**Delega**: un orquestador reparte cada tarea entre subagentes según el tipo de trabajo (arquitectura y seguridad, interfaz o tareas mecánicas)",
          "**Verifica**: el orquestador comprueba el resultado antes de entregarlo e Israel lo revisa antes de desplegar"
        ],
        note: "También ha integrado la API de OpenAI en flujos de trabajo internos."
      },

      // Mismo orden que projects.list: los tres primeros son los destacados
      projects: [
        {
          name: "CTx Tech Experience Hub",
          description: "Congreso tecnológico y de networking en Sevilla. Web bilingüe, venta de entradas con pago por Redsys y panel de gestión propio, hechos en solitario y desde cero con Laravel. La integración de Redsys (tarjeta y Bizum) incluye firma HMAC-SHA256, notificación asíncrona e idempotencia. Más de 7.000 entradas emitidas.",
          url: "https://ctx-tech.com/"
        },
        {
          name: "PopStars Madrid",
          description: "Restaurante de cena con espectáculo. Web, reservas y panel hechos en solitario y desde cero con React y Supabase. La lógica de reservas vive en Edge Functions, con lista de espera automática y QR de un solo uso. Casi 100 reservas de grupo pagadas con Redsys y más de 1.400 comensales en unos 6 meses.",
          url: "https://popstarsmadrid.com/"
        },
        {
          name: "ZigZag Expo Retail",
          description: "Feria B2B de expansión retail en Madrid. Web en 5 idiomas, venta de entradas con Redsys, plano interactivo 2D/3D de stands y facturación integrada con Business Central, en solitario y desde cero con Laravel. Más de 460 leads captados.",
          url: "https://zigzagexpo.com/"
        },
        {
          name: "La Gran Audición (Canal Sur)",
          url: "https://lagranaudicion.com/",
          description: "Web, panel y sistema de votación en plató de un talent show musical. El jurado puntúa desde tablets, y control y realización trabajan en red local, sin depender de internet durante la grabación. El sistema de plató lo desarrolló Israel; la web y el panel, entre dos personas."
        },
        {
          // Sin url: aplicación interna y cliente confidencial
          name: "Gestión de formación obligatoria",
          description: "Aplicación interna para una empresa del sector financiero: matrículas, vencimientos, históricos e informes en Excel y CSV. Hecha con React, TypeScript y PostgreSQL, con apoyo de Lovable."
        },
        {
          name: "beon. Entertainment",
          description: "Plataforma multisite en Laravel que gestiona varios musicales desde un único código base, cada uno con su identidad visual y su analítica.",
          url: "https://beon-entertainment.com/"
        },
        {
          name: "Ciclo Healthy - Plaza Río 2",
          description: "Web de eventos fitness gratuitos con registro por actividad y panel para gestionar las inscripciones.",
          url: "https://ciclohealthyplazario2.com/"
        },
        {
          name: "Finca Alfoliz Origen",
          description: "Landing page de evento con gestión y venta de entradas.",
          url: "https://fincaalfolizorigen.com/"
        }
      ],

      education: {
        degree: "Ciclo Formativo de Grado Superior",
        field: "Desarrollo de Aplicaciones Web",
        school: "Cesur",
        period: "2020"
      },

      links: {
        github: "https://github.com/imorlab",
        linkedin: "https://www.linkedin.com/in/israelmorenolabrador/"
      }
    },

    en: {
      personal: {
        name: "Israel Moreno",
        role: "Full Stack Developer",
        location: "Seville, Spain",
        summary: "Full stack developer with over 3 years building and maintaining websites and platforms in production for events and clients of beon. worldwide. He has built event platforms with online ticket sales and Redsys payments, solo and from scratch."
      },

      experience: {
        current: {
          role: "Full Stack Developer",
          company: "beon. worldwide",
          period: "May 2023 - Present",
          location: "Seville, Spain (Hybrid)",
          responsibilities: [
            "Websites and platforms for events, entertainment and corporate clients: database, backend, frontend and payments",
            "Deployment and maintenance in production: Plesk with Git, Supabase, Cloudflare and Coolify",
            "Integration of the OpenAI API into internal workflows"
          ]
        },
        previous: {
          role: "Web Developer (internship)",
          company: "Iwan21",
          period: "March 2020 - June 2020",
          location: "Seville, Spain",
          stack: "PHP, JavaScript and MySQL"
        }
      },

      skills: {
        backend: ["Laravel (PHP)", "Livewire", "REST APIs", "Supabase", "MySQL", "PostgreSQL"],
        frontend: ["React", "Next.js", "Vue.js", "Tailwind CSS", "JavaScript (ES6+)"],
        payments: ["Redsys", "Git", "GitHub", "Plesk", "Cloudflare", "Coolify"],
        ai: ["Claude Code (multi-agent)", "OpenAI API"]
      },

      languages: ["Spanish: native", "English: reading technical documentation"],

      // Flujo de trabajo con agentes de IA
      ai: {
        intro: "Israel uses Claude Code every day with a multi-agent architecture:",
        steps: [
          "**Break down**: he splits the work into well-scoped tasks before delegating anything",
          "**Delegate**: an orchestrator assigns each task to subagents by type of work (architecture and security, interface, or mechanical tasks)",
          "**Verify**: the orchestrator checks the result before handing it over, and Israel reviews it before deploying"
        ],
        note: "He has also integrated the OpenAI API into internal workflows."
      },

      // Mismo orden que projects.list: los tres primeros son los destacados
      projects: [
        {
          name: "CTx Tech Experience Hub",
          description: "Technology and networking conference in Seville. Bilingual website, ticket sales with Redsys payments and a custom management panel, built solo and from scratch with Laravel. The Redsys integration (card and Bizum) covers HMAC-SHA256 signing, asynchronous notification and idempotency. Over 7,000 tickets issued.",
          url: "https://ctx-tech.com/"
        },
        {
          name: "PopStars Madrid",
          description: "Dinner-show restaurant. Website, bookings and panel built solo and from scratch with React and Supabase. Booking logic lives in Edge Functions, with an automatic waitlist and single-use QR codes. Almost 100 group bookings paid through Redsys and over 1,400 diners in about 6 months.",
          url: "https://popstarsmadrid.com/"
        },
        {
          name: "ZigZag Expo Retail",
          description: "B2B retail expansion fair in Madrid. Website in 5 languages, ticket sales with Redsys, an interactive 2D/3D stand map and invoicing integrated with Business Central, built solo and from scratch with Laravel. Over 460 leads captured.",
          url: "https://zigzagexpo.com/"
        },
        {
          name: "La Gran Audición (Canal Sur)",
          url: "https://lagranaudicion.com/",
          description: "Website, admin panel and on-set voting system for a musical talent show. The jury scores from tablets, and the control and production desks work over a local network, with no need for internet during recording. Israel developed the on-set system; the website and panel were built by two people."
        },
        {
          // Sin url: aplicación interna y cliente confidencial
          name: "Mandatory training management",
          description: "Internal application for a financial sector company: enrolments, due dates, historical records and Excel and CSV reports. Built with React, TypeScript and PostgreSQL, with the support of Lovable."
        },
        {
          name: "beon. Entertainment",
          description: "Multisite Laravel platform that manages several musicals from a single codebase, each with its own visual identity and analytics.",
          url: "https://beon-entertainment.com/"
        },
        {
          name: "Ciclo Healthy - Plaza Río 2",
          description: "Website for free fitness events with sign-up per activity and a panel to manage registrations.",
          url: "https://ciclohealthyplazario2.com/"
        },
        {
          name: "Finca Alfoliz Origen",
          description: "Event landing page with ticket management and sales.",
          url: "https://fincaalfolizorigen.com/"
        }
      ],

      education: {
        degree: "Higher Technical Certificate",
        field: "Web Application Development",
        school: "Cesur",
        period: "2020"
      },

      links: {
        github: "https://github.com/imorlab",
        linkedin: "https://www.linkedin.com/in/israelmorenolabrador/"
      }
    }
  },

  // Función principal para obtener respuesta del chatbot
  async getResponse(question, locale = 'es') {
    const kb = this.knowledgeBase[locale] || this.knowledgeBase.es;
    const normalizedQuestion = question.toLowerCase().trim();
    
    // Detectar intención de la pregunta
    const intent = this.detectIntent(normalizedQuestion, locale);
    
    // Generar respuesta basada en la intención
    return this.generateResponse(intent, kb, locale);
  },

  // Detectar la intención de la pregunta del usuario
  detectIntent(question, locale) {
    const currentPatterns = INTENT_PATTERNS[locale] || INTENT_PATTERNS.es;

    // Buscar coincidencias por prioridad
    if (currentPatterns.greeting.test(question)) return 'greeting';
    if (currentPatterns.farewell.test(question)) return 'farewell';
    if (currentPatterns.thanks.test(question)) return 'thanks';
    // Antes que experiencia y habilidades: sus patrones también casan con "trabajo" o "work"
    if (currentPatterns.ai.test(question)) return 'ai';
    if (currentPatterns.experience.test(question)) return 'experience';
    if (currentPatterns.skills.test(question)) return 'skills';
    if (currentPatterns.projects.test(question)) return 'projects';
    if (currentPatterns.education.test(question)) return 'education';
    if (currentPatterns.contact.test(question)) return 'contact';
    if (currentPatterns.availability.test(question)) return 'availability';
    if (currentPatterns.technologies.test(question)) return 'technologies';
    if (currentPatterns.methodologies.test(question)) return 'methodologies';
    if (currentPatterns.github.test(question)) return 'github';
    if (currentPatterns.cv.test(question)) return 'cv';
    if (currentPatterns.personal.test(question)) return 'personal';

    return 'general';
  },

  // Generar respuesta basada en la intención detectada
  generateResponse(intent, kb, locale) {
    const link = (url) => `<a href="${url}" target="_blank">${url}</a>`;
    const bullets = (items) => items.map((item) => `• ${item}`).join('\n');
    const { current, previous } = kb.experience;
    const aiWorkflow = `${kb.ai.intro}

${kb.ai.steps.map((step, i) => `${i + 1}. ${step}`).join('\n')}

${kb.ai.note}`;
    const featured = kb.projects.slice(0, 3)
      .map((p, i) => `**${i + 1}. ${p.name}**\n${link(p.url)}\n${p.description}`)
      .join('\n\n');
    const others = bullets(kb.projects.slice(3).map((p) => `**${p.name}**: ${p.description}`));

    const responses = {
      es: {
        greeting: [
          "¡Hola! Soy el asistente virtual de Israel Moreno. ¿En qué puedo ayudarte?",
          "¡Hola! ¿Quieres saber más sobre la experiencia y los proyectos de Israel?"
        ],

        farewell: [
          "¡Hasta luego! Vuelve cuando quieras si necesitas más información sobre Israel."
        ],

        thanks: [
          "¡De nada! ¿Hay algo más que te gustaría saber sobre Israel?"
        ],

        personal: [
          `${kb.personal.summary}

Vive en ${kb.personal.location} y trabaja a diario con agentes de código (Claude Code).

¿Quieres que te cuente sus proyectos o cómo trabaja con agentes?`
        ],

        experience: [
          `**${current.role} en ${current.company}**
${current.period} · ${current.location}

${bullets(current.responsibilities)}

**${previous.role} en ${previous.company}**
${previous.period} · ${previous.location} · ${previous.stack}

¿Quieres que te cuente alguno de sus proyectos?`
        ],

        skills: [
          `Estas son las tecnologías con las que trabaja Israel:

**Backend:** ${kb.skills.backend.join(', ')}
**Frontend:** ${kb.skills.frontend.join(', ')}
**Pagos e infraestructura:** ${kb.skills.payments.join(', ')}
**IA:** ${kb.skills.ai.join(', ')}

**Idiomas:** ${kb.languages.join(' · ')}

¿Quieres saber en qué proyectos las ha usado?`
        ],

        projects: [
          `Estos son los proyectos más destacados de Israel, los tres con pago online:

${featured}

**Otros proyectos:**
${others}

En la sección Proyectos tienes el detalle de cada uno.`
        ],

        education: [
          `**${kb.education.degree}**
${kb.education.field} · ${kb.education.school} (${kb.education.period})

**Idiomas:** ${kb.languages.join(' · ')}`
        ],

        contact: [
          `Puedes contactar con Israel por estas vías:

• **Formulario de contacto** de este portfolio
• **LinkedIn:** ${link(kb.links.linkedin)}
• **GitHub:** ${link(kb.links.github)}`
        ],

        availability: [
          `Israel trabaja actualmente en ${current.company}. Para hablar de una oportunidad o una colaboración, escríbele desde el formulario de contacto o por LinkedIn: ${link(kb.links.linkedin)}`
        ],

        technologies: [
          `**Backend:** ${kb.skills.backend.join(', ')}
**Frontend:** ${kb.skills.frontend.join(', ')}
**Pagos e infraestructura:** ${kb.skills.payments.join(', ')}

CTx y ZigZag están hechos con Laravel; PopStars Madrid, con React y Supabase. Los tres cobran con Redsys.`
        ],

        ai: [aiWorkflow],

        methodologies: [aiWorkflow],

        github: [
          `Este es el perfil de GitHub de Israel: ${link(kb.links.github)}`
        ],

        cv: [
          `Puedes descargar el CV de Israel en PDF desde la sección "Sobre Mí" de este portfolio.`
        ],

        general: [
          `Puedo contarte sobre Israel:

• **Experiencia** profesional
• **Proyectos** destacados
• **Habilidades** técnicas
• Cómo trabaja con **agentes de IA**
• Cómo **contactar** con él

¿Por dónde empezamos?`
        ]
      },

      en: {
        greeting: [
          "Hello! I'm Israel Moreno's virtual assistant. How can I help you?",
          "Hi! Would you like to know more about Israel's experience and projects?"
        ],

        farewell: [
          "Goodbye! Come back any time if you need more information about Israel."
        ],

        thanks: [
          "You're welcome! Is there anything else you'd like to know about Israel?"
        ],

        personal: [
          `${kb.personal.summary}

He is based in ${kb.personal.location} and works with coding agents (Claude Code) every day.

Would you like to hear about his projects or how he works with agents?`
        ],

        experience: [
          `**${current.role} at ${current.company}**
${current.period} · ${current.location}

${bullets(current.responsibilities)}

**${previous.role} at ${previous.company}**
${previous.period} · ${previous.location} · ${previous.stack}

Would you like to hear about one of his projects?`
        ],

        skills: [
          `These are the technologies Israel works with:

**Backend:** ${kb.skills.backend.join(', ')}
**Frontend:** ${kb.skills.frontend.join(', ')}
**Payments & infrastructure:** ${kb.skills.payments.join(', ')}
**AI:** ${kb.skills.ai.join(', ')}

**Languages:** ${kb.languages.join(' · ')}

Would you like to know which projects he has used them in?`
        ],

        projects: [
          `These are Israel's featured projects, all three with online payments:

${featured}

**Other projects:**
${others}

You can find the details of each one in the Projects section.`
        ],

        education: [
          `**${kb.education.degree}**
${kb.education.field} · ${kb.education.school} (${kb.education.period})

**Languages:** ${kb.languages.join(' · ')}`
        ],

        contact: [
          `You can contact Israel through:

• The **contact form** on this portfolio
• **LinkedIn:** ${link(kb.links.linkedin)}
• **GitHub:** ${link(kb.links.github)}`
        ],

        availability: [
          `Israel currently works at ${current.company}. To discuss an opportunity or a collaboration, write to him through the contact form or on LinkedIn: ${link(kb.links.linkedin)}`
        ],

        technologies: [
          `**Backend:** ${kb.skills.backend.join(', ')}
**Frontend:** ${kb.skills.frontend.join(', ')}
**Payments & infrastructure:** ${kb.skills.payments.join(', ')}

CTx and ZigZag are built with Laravel; PopStars Madrid, with React and Supabase. All three charge through Redsys.`
        ],

        ai: [aiWorkflow],

        methodologies: [aiWorkflow],

        github: [
          `This is Israel's GitHub profile: ${link(kb.links.github)}`
        ],

        cv: [
          `You can download Israel's CV as a PDF from the "About" section of this portfolio.`
        ],

        general: [
          `I can tell you about Israel's:

• Professional **experience**
• Featured **projects**
• Technical **skills**
• Work with **AI agents**
• **Contact** details

Where shall we start?`
        ]
      }
    };

    const intentResponses = responses[locale]?.[intent] || responses[locale]?.general || responses.es.general;
    const randomIndex = Math.floor(Math.random() * intentResponses.length);
    
    // Convertir saltos de línea a HTML
    const response = intentResponses[randomIndex];
    return response.replace(/\n/g, '<br>');
  }
};
