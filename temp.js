(function () {
  const M_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  
  // Minimal UN Awareness Days relevant to Health/Social/Youth context
  const UN_DAYS = {
    1: [{d: 4, t: "World Braille Day"}, {d: 24, t: "International Day of Education"}, {d: 26, t: "International Day of Clean Energy"}, {d: 27, t: "International Day of Commemoration in Memory of the Victims of the Holocaust"}, {d: 28, t: "International Day of Peaceful Coexistence"}],
    2: [{d: 1, t: "World Interfaith Harmony Week, 1-7 February"}, {d: 2, t: "World Wetlands Day"}, {d: 4, t: "International Day of Human Fraternity"}, {d: 6, t: "International Day of Zero Tolerance to Female Genital Mutilation"}, {d: 10, t: "World Pulses Day"}, {d: 10, t: "International Day of the Arabian Leopard"}, {d: 11, t: "International Day of Women and Girls in Science"}, {d: 12, t: "International Day for the Prevention of Violent Extremism as and when Conducive to Terrorism"}, {d: 13, t: "World Radio Day"}, {d: 17, t: "Global Tourism Resilience Day"}, {d: 20, t: "World Day of Social Justice"}, {d: 21, t: "International Mother Language Day"}],
    3: [{d: 1, t: "Zero Discrimination Day"}, {d: 1, t: "World Seagrass Day"}, {d: 3, t: "World Wildlife Day"}, {d: 5, t: "International Day for Disarmament and Non-Proliferation Awareness"}, {d: 8, t: "International Women's Day"}, {d: 10, t: "International Day of Women Judges"}, {d: 15, t: "International Day to Combat Islamophobia"}, {d: 20, t: "International Day of Happiness"}, {d: 20, t: "French Language Day"}, {d: 21, t: "World Day for Glaciers"}, {d: 21, t: "International Day of Forests"}, {d: 21, t: "Week of Solidarity with the Peoples Struggling against Racism and Racial Discrimination, 21-27 March"}, {d: 21, t: "International Day for the Elimination of Racial Discrimination"}, {d: 21, t: "World Poetry Day"}, {d: 21, t: "International Day of Nowruz"}, {d: 21, t: "World Down Syndrome Day"}, {d: 22, t: "World Water Day"}, {d: 23, t: "World Meteorological Day"}, {d: 24, t: "World Tuberculosis Day"}, {d: 24, t: "International Day for the Right to the Truth concerning Gross Human Rights Violations and for the Dignity of Victims"}, {d: 25, t: "International Day of Remembrance of the Victims of Slavery and the Transatlantic Slave Trade"}, {d: 25, t: "International Day of Solidarity with Detained and Missing Staff Members"}, {d: 30, t: "International Day of Zero Waste"}],
    4: [{d: 2, t: "World Autism Awareness Day"}, {d: 4, t: "International Day for Mine Awareness and Assistance in Mine Action"}, {d: 5, t: "International Day of Conscience"}, {d: 6, t: "International Day of Sport for Development and Peace"}, {d: 7, t: "International Day of Reflection on the 1994 Genocide against the Tutsi in Rwanda"}, {d: 7, t: "World Health Day"}, {d: 12, t: "International Day of Human Space Flight"}, {d: 14, t: "World Chagas Disease Day"}, {d: 15, t: "International Wellness Day"}, {d: 20, t: "Chinese Language Day"}, {d: 21, t: "World Creativity and Innovation Day"}, {d: 22, t: "International Mother Earth Day"}, {d: 23, t: "International Girls in ICT Day"}, {d: 23, t: "World Book and Copyright Day"}, {d: 23, t: "English Language Day"}, {d: 23, t: "Spanish Language Day"}, {d: 24, t: "World Immunization Week, 24-30 April"}, {d: 24, t: "International Day of Multilateralism and Diplomacy for Peace"}, {d: 25, t: "World Malaria Day"}, {d: 25, t: "International Delegate’s Day"}, {d: 26, t: "International Chernobyl Disaster Remembrance Day"}, {d: 26, t: "World Intellectual Property Day"}, {d: 28, t: "World Day for Safety and Health at Work"}, {d: 29, t: "International Day in Memory of the Victims of Earthquakes"}, {d: 30, t: "International Jazz Day"}],
    5: [{d: 1, t: "Vesak, the Day of the Full Moon"}, {d: 2, t: "World Tuna Day"}, {d: 3, t: "World Press Freedom Day"}, {d: 5, t: "World Portuguese Language Day"}, {d: 8, t: "Time of Remembrance and Reconciliation for Those Who Lost Their Lives During the Second World War"}, {d: 9, t: "World Migratory Bird Day"}, {d: 10, t: "International Day of Argania"}, {d: 12, t: "International Day of Plant Health"}, {d: 15, t: "International Day of Families"}, {d: 16, t: "International Day of Living Together in Peace"}, {d: 16, t: "International Day of Light"}, {d: 17, t: "World Telecommunication and Information Society Day"}, {d: 19, t: "World Fair Play Day"}, {d: 20, t: "World Bee Day"}, {d: 21, t: "International Tea Day"}, {d: 21, t: "World Day for Cultural Diversity for Dialogue and Development"}, {d: 22, t: "International Day for Biological Diversity"}, {d: 23, t: "International Day to End Obstetric Fistula"}, {d: 24, t: "International Day of the Markhor"}, {d: 25, t: "World Football Day"}, {d: 25, t: "Week of Solidarity with the Peoples of Non-Self-Governing Territories, 25-31 May"}, {d: 29, t: "International Day of UN Peacekeepers"}, {d: 30, t: "International Day of Potato"}, {d: 31, t: "World No-Tobacco Day"}],
    6: [{d: 1, t: "Global Day of Parents"}, {d: 3, t: "World Bicycle Day"}, {d: 4, t: "International Day of Innocent Children Victims of Aggression"}, {d: 5, t: "World Environment Day"}, {d: 5, t: "International Day for the Fight against Illegal, Unreported and Unregulated Fishing"}, {d: 6, t: "Russian Language Day"}, {d: 7, t: "World Food Safety Day"}, {d: 8, t: "World Oceans Day"}, {d: 10, t: "International Day for Dialogue among Civilizations"}, {d: 11, t: "International Day of Play"}, {d: 12, t: "World Day Against Child Labour"}, {d: 13, t: "International Albinism Awareness Day"}, {d: 14, t: "World Blood Donor Day"}, {d: 15, t: "World Elder Abuse Awareness Day"}, {d: 16, t: "International Day of Family Remittances"}, {d: 17, t: "World Day to Combat Desertification and Drought"}, {d: 18, t: "Sustainable Gastronomy Day"}, {d: 18, t: "International Day for Countering Hate Speech"}, {d: 19, t: "International Day for the Elimination of Sexual Violence in Conflict"}, {d: 20, t: "World Refugee Day"}, {d: 21, t: "International Day of Yoga"}, {d: 21, t: "International Day of the Celebration of the Solstice"}, {d: 23, t: "United Nations Public Service Day"}, {d: 23, t: "International Widows' Day"}, {d: 24, t: "International Day of Women in Diplomacy"}, {d: 25, t: "Day of the Seafarer"}, {d: 26, t: "International Day against Drug Abuse and Illicit Trafficking"}, {d: 26, t: "United Nations International Day in Support of Victims of Torture"}, {d: 27, t: "International Day of Deafblindness"}, {d: 27, t: "Micro-, Small and Medium-sized Enterprises Day"}, {d: 29, t: "International Day of the Tropics"}, {d: 30, t: "International Asteroid Day"}, {d: 30, t: "International Day of Parliamentarism"}],
    7: [{d: 5, t: "International Day of Cooperatives"}, {d: 6, t: "World Rural Development Day"}, {d: 7, t: "World Kiswahili Language Day"}, {d: 11, t: "International Day of Reflection and Commemoration of the 1995 Genocide in Srebrenica"}, {d: 11, t: "World Population Day"}, {d: 11, t: "World Horse Day"}, {d: 12, t: "International Day of Combating Sand and Dust Storms"}, {d: 12, t: "International Day of Hope"}, {d: 15, t: "World Youth Skills Day"}, {d: 18, t: "Nelson Mandela International Day"}, {d: 20, t: "World Chess Day"}, {d: 20, t: "International Moon Day"}, {d: 25, t: "International Day of Women and Girls of African Descent"}, {d: 25, t: "World Drowning Prevention Day"}, {d: 25, t: "International Day for Judicial Well-being"}, {d: 28, t: "World Hepatitis Day"}, {d: 30, t: "International Day of Friendship"}, {d: 30, t: "World Day against Trafficking in Persons"}],
    8: [{d: 1, t: "World Breastfeeding Week, 1-7 August"}, {d: 6, t: "International Day of Awareness of the Special Development Needs and Challenges of Landlocked Developing Countries"}, {d: 9, t: "International Day of the World's Indigenous Peoples"}, {d: 11, t: "World Steelpan Day"}, {d: 12, t: "International Youth Day"}, {d: 19, t: "World Humanitarian Day"}, {d: 21, t: "International Day of Remembrance and Tribute to the Victims of Terrorism"}, {d: 22, t: "International Day Commemorating the Victims of Acts of Violence Based on Religion or Belief"}, {d: 23, t: "International Day for the Remembrance of the Slave Trade and Its Abolition"}, {d: 27, t: "World Lake Day"}, {d: 29, t: "International Day against Nuclear Tests"}, {d: 30, t: "International Day of the Victims of Enforced Disappearances"}, {d: 31, t: "International Day for People of African Descent"}],
    9: [{d: 5, t: "International Day of Charity"}, {d: 5, t: "International Day of the World’s Indigenous Women and Girls"}, {d: 7, t: "International Day of Clean Air for Blue Skies"}, {d: 7, t: "International Day of Police Cooperation"}, {d: 7, t: "World Duchenne Awareness Day"}, {d: 8, t: "International Literacy Day"}, {d: 9, t: "International Day to Protect Education from Attack"}, {d: 12, t: "United Nations Day for South-South Cooperation"}, {d: 15, t: "International Day of Democracy"}, {d: 16, t: "International Day of Science, Technology and Innovation for the South"}, {d: 16, t: "International Day for Interventional Cardiology"}, {d: 16, t: "International Day for the Preservation of the Ozone Layer"}, {d: 17, t: "World Patient Safety Day"}, {d: 18, t: "International Equal Pay Day"}, {d: 20, t: "World Cleanup Day"}, {d: 21, t: "International Day of Peace"}, {d: 23, t: "International Day of Sign Languages"}, {d: 24, t: "World Maritime Day"}, {d: 26, t: "International Day for the Total Elimination of Nuclear Weapons"}, {d: 27, t: "World Tourism Day"}, {d: 28, t: "International Day for Universal Access to Information"}, {d: 29, t: "International Day of Awareness of Food Loss and Waste"}, {d: 30, t: "International Translation Day"}],
    10: [{d: 1, t: "International Coffee Day"}, {d: 1, t: "International Day of Older Persons"}, {d: 2, t: "International Day of Non-Violence"}, {d: 4, t: "World Space Week, 4-10 October"}, {d: 6, t: "World Habitat Day"}, {d: 5, t: "World Teachers’ Day"}, {d: 7, t: "World Cotton Day"}, {d: 9, t: "World Post Day"}, {d: 9, t: "World Migratory Bird Day"}, {d: 9, t: "World Migratory Bird Day"}, {d: 10, t: "World Mental Health Day"}, {d: 11, t: "International Day of the Girl Child"}, {d: 13, t: "International Day for Disaster Risk Reduction"}, {d: 15, t: "International Day of Rural Women"}, {d: 16, t: "World Food Day"}, {d: 17, t: "International Day for the Eradication of Poverty"}, {d: 23, t: "International Day of the Snow Leopard"}, {d: 24, t: "Disarmament Week, 24-30 October"}, {d: 24, t: "United Nations Day"}, {d: 24, t: "World Development Information Day"}, {d: 24, t: "Global Media and Information Literacy Week, 24-31 October"}, {d: 27, t: "World Day for Audiovisual Heritage"}, {d: 29, t: "International Day of Care and Support"}, {d: 31, t: "World Cities Day"}],
    11: [{d: 2, t: "International Day to End Impunity for Crimes against Journalists"}, {d: 5, t: "World Tsunami Awareness Day"}, {d: 6, t: "International Day for Preventing the Exploitation of the Environment in War and Armed Conflict"}, {d: 9, t: "International Week of Science and Peace, 9-15 November"}, {d: 10, t: "World Science Day for Peace and Development"}, {d: 14, t: "World Diabetes Day"}, {d: 15, t: "International Day for the Prevention of and Fight against All Forms of Transnational Organized Crime"}, {d: 17, t: "World Day of Remembrance for Road Traffic Victims"}, {d: 16, t: "International Day of the Mediterranean Diet"}, {d: 16, t: "International Day for Tolerance"}, {d: 18, t: "World Antimicrobial Resistance Awareness Week, 18-24 November"}, {d: 18, t: "World Day for the Prevention of and Healing from Child Sexual Exploitation, Abuse and Violence"}, {d: 21, t: "World Philosophy Day"}, {d: 19, t: "World Toilet Day"}, {d: 20, t: "Africa Industrialization Day"}, {d: 20, t: "World Children's Day"}, {d: 21, t: "World Television Day"}, {d: 24, t: "World Conjoined Twins Day"}, {d: 25, t: "International Day for the Elimination of Violence against Women"}, {d: 26, t: "World Sustainable Transport Day"}, {d: 29, t: "International Day of Solidarity with the Palestinian People"}, {d: 30, t: "Day of Remembrance for all Victims of Chemical Warfare"}],
    12: [{d: 1, t: "World AIDS Day"}, {d: 2, t: "International Day for the Abolition of Slavery"}, {d: 3, t: "International Day of Persons with Disabilities"}, {d: 4, t: "International Day of Banks"}, {d: 4, t: "International Day Against Unilateral Coercive Measures"}, {d: 5, t: "International Volunteer Day for Economic and Social Development"}, {d: 5, t: "World Soil Day"}, {d: 7, t: "International Civil Aviation Day"}, {d: 9, t: "International Day of Commemoration and Dignity of the Victims of the Crime of Genocide and of the Prevention of this Crime"}, {d: 9, t: "International Anti-Corruption Day"}, {d: 10, t: "Human Rights Day"}, {d: 11, t: "International Mountain Day"}, {d: 12, t: "International Day of Neutrality"}, {d: 12, t: "International Universal Health Coverage Day"}, {d: 14, t: "International Day against Colonialism in All its Forms and Manifestations"}, {d: 15, t: "World Turkic Language Family Day"}, {d: 18, t: "International Migrants Day"}, {d: 18, t: "Arabic Language Day"}, {d: 20, t: "International Human Solidarity Day"}, {d: 21, t: "World Meditation Day"}, {d: 21, t: "World Basketball Day"}, {d: 24, t: "International Anti-Cybercrime Day"}, {d: 27, t: "International Day of Epidemic Preparedness"}],
  };

  const container = document.getElementById('calendar-detail-container');
  if (!container) return;

  // Build current month + next 4 months
  const now = new Date();
  let cm = now.getMonth();
  
  let tabsHtml = '';
  let panelsHtml = '';

  for (let i = 0; i < 5; i++) {
    const targetMonth = (cm + i) % 12;
    const targetMonthStr = M_NAMES[targetMonth].toLowerCase();
    
    // Update sidebar tabs (assuming they already exist or we replace them)
    tabsHtml += `<li class="month-item ${i===0?'active':''}" role="tab" aria-selected="${i===0?'true':'false'}" data-month="${targetMonthStr}" tabindex="0"><span class="month-dot"></span>${M_NAMES[targetMonth]}</li>`;

    // Build panel HTML
    const evs = UN_DAYS[targetMonth + 1] || [];
    let evHtml = '';
    
    if (evs.length === 0) {
      evHtml = `<p style="font-size:0.85rem; color:var(--denim-dark); opacity:0.7;">No major UN awareness days this month.</p>`;
    } else {
      let totalPages = Math.ceil(evs.length / 5);
      for(let p=0; p<totalPages; p++) {
        let pageEvs = evs.slice(p*5, (p+1)*5);
        evHtml += `<div class="cal-page" data-page="${p}" style="display: ${p === 0 ? 'block' : 'none'};">`;
        pageEvs.forEach(ev => {
          // Highlight if it's "this week" or "today" for the current month
          let isToday = (i === 0 && ev.d === now.getDate());
          let color = isToday ? 'var(--red)' : 'var(--denim)';
          let displayDate = isToday ? `Today` : `${M_NAMES[targetMonth].substring(0,3)} ${ev.d}`;
          
          evHtml += `
            <div class="cal-event">
              <span class="ev-dot" style="background:${color};"></span>
              <div>
                <p class="ev-date" style="${isToday?'color:var(--red);font-weight:bold;':''}">${displayDate}</p>
                <p class="ev-name">${ev.t}</p>
              </div>
            </div>
          `;
        });
        evHtml += `</div>`;
      }
      
      if (totalPages > 1) {
        evHtml += `
          <div class="cal-pagination" style="display:flex; justify-content:center; gap:16px; margin-top:24px; border-top:2px dashed var(--denim-pale); padding-top:16px;">
            <button class="cal-prev" data-total="${totalPages}" style="background:var(--kraft-dark); border:none; color:var(--cream); font-weight:bold; padding:8px 16px; border-radius:6px; cursor:pointer; font-family:var(--font-classic);" disabled>← Prev</button>
            <span class="cal-page-ind" style="font-family:var(--font-classic); font-weight:bold; color:var(--navy); align-self:center;">1 / ${totalPages}</span>
            <button class="cal-next" data-total="${totalPages}" style="background:var(--red); border:none; color:var(--cream); font-weight:bold; padding:8px 16px; border-radius:6px; cursor:pointer; font-family:var(--font-classic);">Next →</button>
          </div>
        `;
      }
    }

    panelsHtml += `
      <div id="detail-${targetMonthStr}" role="tabpanel" class="${i===0?'':'detail-hidden'}">
        <div class="cal-month-name">${M_NAMES[targetMonth]}</div>
        <div class="cal-events">
          ${evHtml}
        </div>
      </div>
    `;
  }

  // Update DOM
  const sidebarList = document.querySelector('.month-list');
  if (sidebarList) sidebarList.innerHTML = tabsHtml;
  container.innerHTML = panelsHtml;

  // Rebind tab listeners
  const items  = document.querySelectorAll('.month-item');
  const panels = document.querySelectorAll('[role="tabpanel"]');
  
  function show(m) {
    panels.forEach(p => p.classList.add('detail-hidden'));
    items.forEach(i => { i.classList.remove('active'); i.setAttribute('aria-selected','false'); });
    const p = document.getElementById('detail-' + m);
    const i = document.querySelector(`[data-month="${m}"]`);
    if (p) p.classList.remove('detail-hidden');
    if (i) { i.classList.add('active'); i.setAttribute('aria-selected','true'); }
  }
  
  items.forEach(item => {
    item.addEventListener('click', () => show(item.dataset.month));
    item.addEventListener('keydown', e => { if (e.key==='Enter'||e.key===' ') { e.preventDefault(); show(item.dataset.month); } });
  });

  // Pagination Logic
  document.querySelectorAll('.cal-pagination').forEach(pag => {
    let current = 0;
    const prev = pag.querySelector('.cal-prev');
