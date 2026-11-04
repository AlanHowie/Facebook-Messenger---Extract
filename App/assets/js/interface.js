
$(document).ready(function () {
  var $app = $("#app");
  var $msgs = $app.find(".msg");
  var $tools = $("#tools");
  var active_filter = "all";

  const tools = [
    ["all", "All"],
    ["img", "Images"],
    ["video", "Videos"],
    //['link', 'Links'],
  ];

  $tools.append(
    tools
      .map(function (v) {
        return `<li><label for="tool_filter_${v[0]}"><input id="tool_filter_${v[0]}" type="checkbox" data-filter="${v[0]}" />${v[1]}</label></li>`;
      })
      .join("")
  );

  var $tools_checkbox = $tools.find("input[type=checkbox]");
  $tools_checkbox.prop("checked", false);
  $tools_checkbox.filter('[data-filter="all"]').prop("checked", true);
  let tools_hidden = 0;
  $tools_checkbox.each((i, e) => {
    const $e = $(e);
    let filter = $e.data("filter");
    if (filter != "all") {
      if ($msgs.filter('.' + filter).length == 0) {
        $e.parent().hide();
        tools_hidden++;
      }
    }
  });
  if (tools_hidden == $tools_checkbox.length - 1) {
    $tools.hide();
  }

  // Pull the nickname from the geenrated messages
  var $notYouNames = $msgs.filter(":not(.you)").find("div.meta div.name");
  if ($notYouNames) {
    var aliases = new Set();
    $notYouNames.each((i, e) => {
      aliases.add(e.innerText);
    });

    var aliasesList = [];
    for (const value of aliases) {
      aliasesList.push(["<li>", value, "</li>"].join(""));
    }

    $aliases = $("#header .alias");
    if (aliasesList.length) {
      $aliases.find("ul")[0].innerHTML = aliasesList.join("");
      $aliases.show();
    }
  }

  function changeFilter(data_filter, cb) {
    active_filter = data_filter;
    $tools_checkbox.each((i, e) => {
      const $e = $(e);
      $e.prop("checked", data_filter == $e.data("filter"));
    });

    setTimeout(function () {
      if (data_filter == "all") {
        $msgs.show();
      } else {
        $msgs.each((i, e) => {
          var $el = $(e);
          if ($el.hasClass(data_filter)) {
            $el.show();
          } else {
            $el.hide();
          }
        });
      }
      if (cb) cb();
    }, 0);
  }

  $tools_checkbox.click((e) => {
    var $target = $(e.currentTarget);
    if ($target.prop("checked") == false) {
      e.preventDefault();
      return false;
    }

    var data_filter = $target.data("filter");
    if (data_filter == active_filter) {
      return;
    }
    changeFilter(data_filter);
  });

  function scrollToMsg(id) {
    $tools_checkbox.prop("checked", false);
    $tools_checkbox.filter('[data-filter="all"]').prop("checked", true);

    var msg = $("#msg_" + id);
    if (msg) {
      $("html, body").animate(
        {
          scrollTop: msg.offset().top,
        },
        "slow"
      );
    }
  }

  $msgs.find("a.index").on("click", function (e) {
    e.preventDefault();
    var target = $(e.currentTarget);
    changeFilter("all", function () {
      scrollToMsg(target[0].getAttribute("href").substring(1));
    });
  });

  // Image Album

  ($.magnificPopup.defaults.image.markup =
    '<div class="mfp-figure">' +
    '<div class="mfp-close"></div>' +
    "<figure>" +
    '<div class="mfp-img"></div>' +
    "<figcaption>" +
    '<div class="mfp-bottom-bar">' +
    '<div class="mfp-actions"><button>Jump To Post</button></div>' +
    '<div class="mfp-counter"></div>' +
    "</div>" +
    "</figcaption>" +
    "</figure>" +
    "</div>"),
    $msgs.find("a.pic").on("click", function (e) {
      e.preventDefault();
      var target = $(e.currentTarget);
      var $chat = target.closest(".chat");
      if ($chat) {
        var $gallery = $chat.find("a.pic img");

        var show_data = new Array();
        $gallery.each(function () {
          show_data.push({
            src: this.getAttribute("src"),
          });
        });

        // or objects
        $.magnificPopup.open({
          items: show_data,
          type: "image",
          gallery: {
            enabled: true, // set to true to enable gallery
          },
          callbacks: {
            open: function () {
              var $actions = this.content.find(".mfp-actions");

              if (active_filter == "all") {
                $actions.hide();
              } else {
                $actions.find("button").on("click", function (e) {
                  $.magnificPopup.close();

                  var activeMsgIndex = $chat
                    .closest(".msg")
                    .find("div.meta a.index")[0]
                    .getAttribute("href")
                    .substring(1);

                  changeFilter("all", function () {
                    scrollToMsg(activeMsgIndex);
                  });
                });
              }
            },
          },
        });
      }
    });

  function timeElapsed(fromDate) {
    const now = new Date();
    let delta = Math.floor((now - fromDate) / 1000); // total seconds

    const years = Math.floor(delta / (3600 * 24 * 365));
    delta -= years * 3600 * 24 * 365;

    const months = Math.floor(delta / (3600 * 24 * 30));
    delta -= months * 3600 * 24 * 30;

    const days = Math.floor(delta / (3600 * 24));
    delta -= days * 3600 * 24;

    const hours = Math.floor(delta / 3600);
    delta -= hours * 3600;

    const minutes = Math.floor(delta / 60);
    return `${years}y ${months}mo ${days}d ${hours}h ${minutes}m`;
  }

  function parseUKDateTime(str) {
    const [datePart, timePart] = str.split(", ");

    if (timePart === undefined)
      return undefined;

    const [day, month, year] = datePart.split("/").map(Number);
    const [hour, minute] = timePart.split(":").map(Number);

    // Construct as UK time (Europe/London)
    return (new Date(Date.UTC(year, month - 1, day, hour, minute)));
  }


  $msgs.filter(".date-change").each(function () {
    var dateStr = this.textContent;
    if (dateStr) {
      var date = parseUKDateTime(dateStr);
      if (date !== undefined) {
        var elapsed = timeElapsed(date);
        $(this).append(
          `<span class="elapsed">, ${elapsed}</span>`
        );
      }
    }
  });
});
