/* Customer presentation only. Identity and order authorization stay on the server. */
(() => {
  const previousSpace = showSpace;
  let generation = 0;
  showSpace = async function(intent) {
    const request = ++generation;
    await previousSpace(intent);
    if (account || !visitor || !customerProfile || !$('#customerForm')) return;
    const content = $('#modalContent');
    const form = $('#customerForm');
    const email = visitor.email;
    content.innerHTML = `<section class="customer-space"><header class="customer-heading"><div><h2>Mi espacio</h2><p>Hola, ${esc(customerProfile.name)}. Encontrá acá tus compras y tus datos.</p></div><button type="button" data-google-logout>Cerrar sesión</button></header><div class="customer-columns"><div><section class="customer-section"><div class="customer-section-title"><h3>Mis pedidos y reservas</h3><button id="refreshCustomer">Actualizar</button></div><div id="customerPurchases" role="status">Cargando tus pedidos…</div></section><section class="customer-section"><h3>Mis consultas</h3><p>Consultanos por un producto o por el estado de tu compra.</p><a class="primary" href="https://wa.me/${esc(state.settings.phone)}?text=${encodeURIComponent('Hola, quisiera consultar por mi compra en Paola Aromas.')}" target="_blank" rel="noopener noreferrer">Hablar por WhatsApp</a></section></div><aside><section class="customer-section"><h3>Mis datos</h3><p><strong>${esc(customerProfile.name)}</strong><br>${esc(email)}</p><details id="customerEdit"><summary>Editar mi nombre</summary></details></section><section class="customer-section"><h3>Mis domicilios</h3><div id="customerAddresses">Cargando…</div><p class="muted">Podés indicar otra dirección al realizar tu próxima compra.</p></section><section class="customer-section"><h3>Mis facturas</h3><p>Las facturas fiscales todavía no están disponibles en este apartado.</p><p class="muted">Para solicitar una, contactanos por WhatsApp con tu número de pedido.</p></section><section class="customer-section"><h3>Mis favoritos</h3><p>${state.favorites.length} productos guardados</p><button id="customerFavorites">Ver mis favoritos</button></section></aside></div></section>`;
    $('#customerEdit').append(form);
    $('#customerFavorites').onclick = () => { $('#modal').close(); onlyFav=true; category=''; sub=''; renderStore(); $('#catalog').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}); };
    $('#refreshCustomer').onclick = () => showSpace();
    try {
      const data = await api('/api/orders');
      if (request !== generation || !content.querySelector('#customerPurchases') || visitor?.email !== email) return;
      const orders = data.orders || [];
      $('#customerPurchases').innerHTML = orders.length ? orders.map(o => `<article class="customer-order"><div class="customer-order-top"><strong>Pedido ${esc(o.id.slice(0,8))}</strong><time>${esc(new Date(o.createdAt).toLocaleDateString('es-AR'))}</time></div><p><span class="pill">${esc(o.status)}</span>${o.reservationExpired?' <span class="muted">Reserva vencida</span>':''}</p><p>Total: <strong>${money(o.total)}</strong></p><details><summary>Ver detalle</summary>${orderCard(o)}<p>${esc(o.customer?.address || 'Retiro en el local')}</p><a href="https://wa.me/${esc(state.settings.phone)}?text=${encodeURIComponent('Hola, quisiera consultar por el pedido '+o.id)}" target="_blank" rel="noopener noreferrer">Consultar este pedido</a></details></article>`).join('') : '<p>Todavía no tenés pedidos con esta cuenta.</p><p class="muted">Las compras como invitado se consultan desde el enlace privado del pedido.</p>';
      const addresses = [...new Set(orders.filter(o=>o.delivery==='shipping' && o.customer?.address).map(o=>o.customer.address))];
      $('#customerAddresses').innerHTML = addresses.length ? addresses.map(a=>`<p class="customer-address">${esc(a)}</p>`).join('') : '<p>Aún no hay domicilios utilizados en tus pedidos.</p>';
    } catch(error) {
      if (request !== generation || !$('#customerPurchases')) return;
      $('#customerPurchases').textContent = error.message;
      $('#customerAddresses').textContent = 'No se pudieron cargar los domicilios. Tocá Actualizar para reintentar.';
    }
  };
})();
