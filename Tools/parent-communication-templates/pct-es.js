/* pct-es.js - "085 Spanish templates (16)": the Spanish subject and body of
   every built-in template on 085 Parent Communication Templates.

   Written by hand in neutral Latin American Spanish, in the formal "usted"
   register, warm and professional like the English. Gender-neutral where the
   English is ("Estimado/a", "[Student]" rather than "su hijo/a"). Nothing is
   translated at run time and nothing leaves the browser.

   THE FIELD KEYS STAY ENGLISH. [Student], [Parent/Guardian], [Class],
   [Teacher Name], [Date], [Assignment], [Grade] and [Time] are the same keys
   the page's mergeText() and blanks use, so a value typed once fills both
   languages. The free prompts (for example [describa lo que hizo bien]) are
   written in Spanish: the teacher types over them, and a blank typed in
   English is not translated, so type it in the family's language.

   Shape (a later language adds a key beside `es`; nothing else changes):
     window.PctTranslations = { es: { label, ui: {...}, templates: { <id>: { subject, body } } } } */
(function (global) {
  'use strict';
  global.PctTranslations = {
    es: {
      label: 'Español',
      ui: { subject: 'Asunto', divider: '--------------------------------' },
      templates: {
        pos_praise: {
          subject: 'Una nota breve sobre [Student]',
          body: 'Estimado/a [Parent/Guardian]:\n\nQuería tomarme un momento para compartirle algo positivo. Hoy, en [Class], [Student] [describa lo que hizo bien]. Me llamó mucho la atención y quise que usted lo supiera.\n\nGracias por todo lo que hace en casa para apoyar a [Student]; se nota.\n\nCon aprecio,\n[Teacher Name]'
        },
        pos_improvement: {
          subject: '[Student] está avanzando mucho',
          body: 'Estimado/a [Parent/Guardian]:\n\nQuería contarle que [Student] ha mejorado notablemente en [Class] últimamente, sobre todo en [habilidad o conducta específica]. Me enorgullece su esfuerzo, y espero que [Student] lo escuche de parte de ambos.\n\nUn cordial saludo,\n[Teacher Name]'
        },
        pos_kindness: {
          subject: '[Student] alegró el día de alguien hoy',
          body: 'Estimado/a [Parent/Guardian]:\n\nTenía que compartirle esto: hoy en [Class], [Student] [describa el gesto amable]. Son de esos gestos que no aparecen en una boleta de calificaciones, pero que importan igual. Gracias por formar a alguien que se fija en los demás.\n\n[Teacher Name]'
        },
        pos_thankyou: {
          subject: 'Gracias por [lo que hizo]',
          body: 'Estimado/a [Parent/Guardian]:\n\nMuchas gracias por [su trabajo como voluntario/a / acompañar al grupo / su donación] en [evento o actividad] el [Date]. Su ayuda fue muy valiosa, y los estudiantes también lo notaron.\n\nNo podríamos hacer lo que hacemos sin un apoyo como el suyo.\n\nCon gratitud,\n[Teacher Name]'
        },
        aca_missing: {
          subject: 'Trabajo pendiente de [Student] en [Class]',
          body: 'Estimado/a [Parent/Guardian]:\n\nQuería avisarle que, al [Date], [Student] tiene trabajos pendientes o entregados tarde en [Class]:\n\n- [Assignment]\n\nLos trabajos pendientes todavía se pueden entregar hasta el [fecha límite de entrega] y contarán para la calificación. Le agradecería que converse con [Student] sobre esto cuando pueda, y que se comunique conmigo si hay alguna situación que esté dificultando la entrega de los trabajos.\n\nGracias,\n[Teacher Name]'
        },
        aca_grade: {
          subject: 'La calificación de [Student] en [Class]',
          body: 'Estimado/a [Parent/Guardian]:\n\nMe comunico con usted porque, al [Date], la calificación de [Student] en [Class] bajó a [Grade]. El factor principal parece ser [motivo].\n\nMe gustaría trabajar con [Student] en un plan para mejorar esta situación: [ideas: tutorías, repetir exámenes, organización]. Si desea conversar más al respecto, dígame cuándo le queda bien.\n\n[Teacher Name]'
        },
        aca_makeup: {
          subject: 'Trabajo por reponer de [Student]',
          body: 'Estimado/a [Parent/Guardian]:\n\nAhora que [Student] ya regresó, estos son los trabajos que debe reponer por haber faltado el [Date]:\n\n- [Assignment]\n\nLa fecha límite para entregarlos es el [fecha límite de entrega]. Avíseme si [Student] necesita apoyo adicional para ponerse al día.\n\n[Teacher Name]'
        },
        aca_tutor: {
          subject: 'Ayuda adicional para [Student] en [Class]',
          body: 'Estimado/a [Parent/Guardian]:\n\nMe gustaría ofrecerle a [Student] apoyo adicional en [Class] con [tema o habilidad]. Mi horario disponible para tutorías o ayuda extra es: [Time]. Si le conviene con su agenda, aquí estoy; sin ninguna presión, solo quería asegurarme de que tenga presente esta opción.\n\n[Teacher Name]'
        },
        beh_concern: {
          subject: 'Un asunto de conducta en [Class]',
          body: 'Estimado/a [Parent/Guardian]:\n\nQuería informarle sobre algo que ocurrió en [Class] el [Date]: [descripción de lo ocurrido].\n\nLo conversamos en clase y le expliqué a [Student] lo que se espera de ahora en adelante: [expectativa a futuro]. Quise que usted lo supiera directamente por mí. Si desea conversarlo, por favor comuníquese conmigo.\n\n[Teacher Name]'
        },
        meet_request: {
          subject: 'Solicitud de reunión sobre [Student]',
          body: 'Estimado/a [Parent/Guardian]:\n\nMe gustaría coordinar un momento para conversar sobre el progreso de [Student] en [Class]. ¿Le vendría bien [opción 1] o [opción 2]? Podemos reunirnos en persona, por teléfono o de forma virtual, como le resulte más fácil.\n\nEn espera de conversar con usted,\n[Teacher Name]'
        },
        meet_confirm: {
          subject: 'Confirmación de nuestra reunión sobre [Student]',
          body: 'Estimado/a [Parent/Guardian]:\n\nLe confirmo nuestra reunión sobre [Student] el [Date], a la hora acordada ([Time]), [lugar, teléfono o enlace de video]. Avíseme si algo cambia de su parte.\n\nHasta entonces,\n[Teacher Name]'
        },
        log_absence: {
          subject: 'Consulta sobre la asistencia de [Student]',
          body: 'Estimado/a [Parent/Guardian]:\n\nHe notado que [Student] ha faltado a [Class] varias veces en los últimos días. Quería saber si todo está bien y avisarle que con gusto ayudaré a [Student] a ponerse al día con lo que haya perdido.\n\n[Teacher Name]'
        },
        log_fieldtrip: {
          subject: 'Recordatorio: [evento] el [Date]',
          body: 'Estimado/a [Parent/Guardian]:\n\nLe recuerdo que el grupo de [Class] tiene [evento] el [Date]. Por favor, asegúrese de que [Student] lleve [artículos necesarios] y de que la autorización firmada se entregue a más tardar el [fecha límite].\n\n¡Gracias!\n[Teacher Name]'
        },
        log_supplies: {
          subject: '[Student] aún necesita [artículo]',
          body: 'Estimado/a [Parent/Guardian]:\n\nUn recordatorio: [Student] todavía debe traer [materiales o formularios] para [Class]. Si por cualquier motivo esto representa una dificultad, por favor avíseme; con gusto ayudaré a encontrar una solución.\n\nGracias,\n[Teacher Name]'
        },
        log_welcome: {
          subject: '¡Les doy la bienvenida a [Class]!',
          body: 'Estimado/a [Parent/Guardian]:\n\n¡Les doy la bienvenida a [Class]! Me alegra mucho tener a [Student] como estudiante este año. Algunos puntos rápidos: [lista de útiles, preferencias de comunicación, expectativas del salón de clases].\n\nNo dude en comunicarse conmigo en cualquier momento a través de [información de contacto]. Espero que tengamos un excelente año.\n\n[Teacher Name]'
        },
        log_progress: {
          subject: 'Actualización del progreso de [Student] — [Class]',
          body: 'Estimado/a [Parent/Guardian]:\n\nLe comparto una breve actualización sobre el progreso de [Student] en [Class] al [Date]:\n\nCalificación actual: [Grade]\nFortalezas: [fortalezas]\nÁreas por trabajar: [áreas]\n\nAvíseme si desea conversar más al respecto.\n\n[Teacher Name]'
        }
      }
    }
  };
})(typeof window !== 'undefined' ? window : globalThis);
