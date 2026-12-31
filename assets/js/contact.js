/* Contact form: pressing Send opens a new Gmail message to validuscast@gmail.com
   with the subject and text filled in. The visitor presses Send in Gmail.
   If Gmail does not open (pop-up blocked, or no Gmail account), the status line
   offers the same message in the visitor's own email app (mailto link). */
(function () {
  var TO = 'validuscast@gmail.com';
  var form = document.getElementById('contact-form');
  if (!form) return;
  var status = document.getElementById('form-status');

  function compose() {
    var name = form.name.value.trim(), company = form.company.value.trim(), msg = form.message.value.trim();
    var subject = 'Part enquiry from ' + name + (company ? ', ' + company : '');
    var body = msg + '\n\n' + name + (company ? '\n' + company : '') + '\n' + form.email.value.trim();
    return { subject: subject, body: body };
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.name.value.trim() || !form.email.value.trim() || !form.message.value.trim()) {
      status.className = 'form-status err';
      status.textContent = 'Please fill in your name, email and message.';
      return;
    }
    var c = compose(), q = encodeURIComponent;
    var gmail = 'https://mail.google.com/mail/?view=cm&fs=1&to=' + q(TO) + '&su=' + q(c.subject) + '&body=' + q(c.body);
    var mailto = 'mailto:' + TO + '?subject=' + q(c.subject) + '&body=' + q(c.body);
    var w = window.open(gmail, '_blank');
    if (w) try { w.opener = null; } catch (x) {}
    status.className = 'form-status ok';
    status.innerHTML = '';
    var t = document.createElement('span');
    t.textContent = w === null ? 'Gmail did not open. ' : 'Your message is ready in Gmail. Press Send there. ';
    var a = document.createElement('a');
    a.className = 'link'; a.href = mailto; a.textContent = 'Use my email app instead';
    status.appendChild(t); status.appendChild(a);
  });
})();
