import './Tools.css';

export function Tools() {

    const toolsRef = useRef<HTMLUListElement>(null);

    useEffect(() => {
        if (toolsRef.current) {
            init($(toolsRef.current))
        }
    }, []);

    return (        
        <ul id="tools" ref={toolsRef}>
        </ul>
    )
}

/**
 * Client Side
 */

import $, { Cash } from 'cash-dom';
import "../lib/animate";
import { useRef, useEffect } from 'react';

const c_scroll_speed = 300


type filter_t = "all" | "img" | "video"
var active_filter: filter_t = "all";

type tool_t = [
    filter_t,
    string
]

const tools: tool_t[] = [
    ["all", "All"],
    ["img", "Images"],
    ["video", "Videos"],
    //['link', 'Links'],
];



function init($tools: Cash) {

    elClassList = $("#ClassList");

    var $msgs = elClassList.find('.msg')

    // Create tools
    //var $tools = $("#tools");;
    if ($tools === null)
        return;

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
    $tools_checkbox.each((_i, e) => {
        const $e = $(e);

        let filter = $e.data("filter") as filter_t;;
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

    function changeFilter(data_filter: filter_t, cb?: () => void) {
        active_filter = data_filter;
        $tools_checkbox.each((_i, e) => {
            const $e = $(e);
            $e.prop("checked", data_filter == $e.data("filter"));
        });

        setTimeout(function () {
            if (data_filter == "all") {
                $msgs.show();
            } else {
                $msgs.each((_i, e) => {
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

    $tools_checkbox.on('click', (e) => {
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

    function scrollToMsg(id: string) {
        $tools_checkbox.prop("checked", false);
        $tools_checkbox.filter('[data-filter="all"]').prop("checked", true);

        var msg = $("#msg_" + id);
        if (msg) {
            let offset = msg.offset()
            if (offset) {
                $("html, body").animate(
                    {
                        scrollTop: offset.top,
                    },
                    c_scroll_speed
                );
            }
        }
    }

    $msgs.find("a.index").on("click", function (e) {
        e.preventDefault();
        var target = $(e.currentTarget);
        changeFilter("all", function () {
            if (target.length > 0) {
                let t = target[0]
                if (t) {
                    const href = t.getAttribute("href")
                    if (href) {
                        scrollToMsg(href.substring(1));
                    }
                }
            }
        });
    });


};