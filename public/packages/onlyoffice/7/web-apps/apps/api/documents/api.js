/**
 * OnlyOffice Document Editor API
 *
 * 用于将 OnlyOffice 编辑器嵌入到外部网页的 JavaScript API
 *
 * @version 7.4.1
 * @see https://api.onlyoffice.com/editors/basic
 */

(function (DocsAPI, window, document, undefined) {
    'use strict';

    /**
     * 向目标窗口发送 postMessage 消息
     * @param {Window} targetWindow - 目标窗口对象
     * @param {Object} message - 要发送的消息对象
     */
    function postMessage(targetWindow, message) {
        if (targetWindow && targetWindow.postMessage && window.JSON) {
            // 如果消息包含 event 属性，则序列化为 JSON 字符串
            if (message.data?.event) {
                message = JSON.stringify(message);
            }
            console.log('[api.js postMessage] 发送消息到编辑器 iframe');
            console.log('[api.js postMessage] 消息内容:', message);
            console.log('[api.js postMessage] targetWindow:', targetWindow);
            targetWindow.postMessage(message, '*');
            console.log('[api.js postMessage] postMessage 调用完成，消息已发送');
        }
    }

    /**
     * 深度合并两个对象
     * @param {Object} target - 目标对象
     * @param {Object} source - 源对象
     * @returns {Object} 合并后的对象
     */
    function deepMerge(target, source) {
        for (var key in source) {
            if (source.hasOwnProperty(key)) {
                if (target[key] === undefined) {
                    target[key] = source[key];
                } else if (typeof target[key] === 'object' && typeof source[key] === 'object') {
                    deepMerge(target[key], source[key]);
                }
            }
        }
        return target;
    }

    /**
     * 消息调度器
     * 处理与编辑器 iframe 之间的 postMessage 通信
     *
     * @constructor
     * @param {Function} callback - 消息回调函数
     * @param {Object} context - 回调函数的上下文
     */
    var MessageDispatcher = function (callback, context) {
        var messageCallback = callback;
        var messageContext = context || window;

        /**
         * 消息事件处理器
         * @param {MessageEvent} event - 消息事件
         */
        var onMessage = function (event) {
            handleMessage(event);
        };

        /**
         * 处理消息
         * @param {MessageEvent} event - 消息事件
         */
        var handleMessage = function (event) {
            // 验证消息来源
            if (event && window.JSON && messageContext.frameOrigin === event.origin) {
                try {
                    var data = event.data;
                    if (messageCallback) {
                        messageCallback.call(messageContext, data);
                    }
                } catch (error) {
                    // 静默处理错误
                }
            }
        };

        // 绑定消息事件
        (function () {
            if (window.addEventListener) {
                window.addEventListener('message', onMessage, false);
            } else if (window.attachEvent) {
                window.attachEvent('onmessage', onMessage);
            }
        }).call(this);

        return {
            /**
             * 解绑事件
             */
            unbindEvents: function () {
                if (window.removeEventListener) {
                    window.removeEventListener('message', onMessage, false);
                } else if (window.detachEvent) {
                    window.detachEvent('onmessage', onMessage);
                }
            }
        };
    };

    /**
     * DocEditor 构造函数
     * 创建 OnlyOffice 文档编辑器实例
     *
     * @constructor
     * @param {string} placeholderId - 占位符元素的 ID
     * @param {Object} config - 编辑器配置对象
     *
     * @example
     * var docEditor = new DocsAPI.DocEditor("placeholder", {
     *     document: {
     *         fileType: "docx",
     *         key: "unique-document-key",
     *         title: "Example Document.docx",
     *         url: "https://example.com/document.docx"
     *     },
     *     editorConfig: {
     *         mode: "edit",
     *         lang: "zh"
     *     }
     * });
     */
    DocsAPI.DocEditor = function (placeholderId, config) {
        var self = this;
        var options = config || {};

        // 合并默认配置
        deepMerge(options, DocsAPI.DocEditor.defaultConfig);

        // 根据事件处理器设置编辑器能力标志
        options.editorConfig.canUseHistory = options.events && !!options.events.onRequestHistory;
        options.editorConfig.canHistoryClose = options.events && !!options.events.onRequestHistoryClose;
        options.editorConfig.canHistoryRestore = options.events && !!options.events.onRequestRestore;
        options.editorConfig.canSendEmailAddresses = options.events && !!options.events.onRequestEmailAddresses;
        options.editorConfig.canRequestEditRights = options.events && !!options.events.onRequestEditRights;
        options.editorConfig.canRequestClose = options.events && !!options.events.onRequestClose;
        options.editorConfig.canRename = options.events && !!options.events.onRequestRename;
        options.editorConfig.canMakeActionLink = options.events && !!options.events.onMakeActionLink;
        options.editorConfig.canRequestUsers = options.events && !!options.events.onRequestUsers;
        options.editorConfig.canRequestSendNotify = options.events && !!options.events.onRequestSendNotify;
        options.editorConfig.mergeFolderUrl = options.editorConfig.mergeFolderUrl || options.editorConfig.saveAsUrl;
        options.editorConfig.canRequestSaveAs = options.events && !!options.events.onRequestSaveAs;
        options.editorConfig.canRequestInsertImage = options.events && !!options.events.onRequestInsertImage;
        options.editorConfig.canRequestMailMergeRecipients = options.events && !!options.events.onRequestMailMergeRecipients;
        options.editorConfig.canRequestCompareFile = options.events && !!options.events.onRequestCompareFile;
        options.editorConfig.canRequestSharingSettings = options.events && !!options.events.onRequestSharingSettings;
        options.editorConfig.canRequestCreateNew = false;
        options.editorConfig.canRequestReferenceData = options.events && !!options.events.onRequestReferenceData;
        options.editorConfig.canRequestOpen = options.events && !!options.events.onRequestOpen;
        options.editorConfig.canRequestSelectDocument = options.events && !!options.events.onRequestSelectDocument;
        options.editorConfig.canRequestSelectSpreadsheet = options.events && !!options.events.onRequestSelectSpreadsheet;
        options.editorConfig.canRequestReferenceSource = options.events && !!options.events.onRequestReferenceSource;

        // 设置框架编辑器 ID 和父窗口源
        options.frameEditorId = placeholderId;
        options.parentOrigin = window.location.origin;

        // 鼠标事件处理
        var placementMatch;

        var onMouseUp = function (event) {
            processMouseEvent(event);
        };

        var attachMouseEvents = function () {
            if (window.addEventListener) {
                window.addEventListener('mouseup', onMouseUp, false);
            } else if (window.attachEvent) {
                window.attachEvent('onmouseup', onMouseUp);
            }
        };

        var detachMouseEvents = function () {
            if (window.removeEventListener) {
                window.removeEventListener('mouseup', onMouseUp, false);
            } else if (window.detachEvent) {
                window.detachEvent('onmouseup', onMouseUp);
            }
        };

        // 检查 URL 中的 placement 参数（用于桌面应用）
        placementMatch = /[\?\&]placement=(\w+)&?/.exec(window.location.search);
        if (placementMatch && placementMatch.length && placementMatch[1] === 'desktop') {
            options.editorConfig.targetApp = placementMatch[1];
            if (!options.editorConfig.customization) {
                options.editorConfig.customization = {};
            }
            options.editorConfig.customization.about = false;
            options.editorConfig.customization.compactHeader = false;
        }

        var iframeElement;
        var placeholderElement = document.getElementById(placeholderId);

        /**
         * 验证配置参数
         * @returns {boolean} 配置是否有效
         */
        function validateConfig() {
            if (options.document) {
                // 检查文档 URL 和文件类型
                if (!options.document.url ||
                    ((typeof options.document.fileType !== 'string' || options.document.fileType === '') &&
                     (typeof options.documentType !== 'string' || options.documentType === ''))) {
                    return false;
                }

                var fileTypeFromDocType;

                // 检查旧版 documentType 参数
                if (options.documentType === 'text' ||
                    options.documentType === 'spreadsheet' ||
                    options.documentType === 'presentation') {
                    console.warn('The "documentType" parameter for the config object must take one of the values word/cell/slide.');
                }

                // 根据 documentType 推断文件类型
                if (typeof options.documentType === 'string' && options.documentType !== '') {
                    fileTypeFromDocType = {
                        'text': 'docx',
                        'text-pdf': 'pdf',
                        'spreadsheet': 'xlsx',
                        'presentation': 'pptx',
                        'word': 'docx',
                        'cell': 'xlsx',
                        'slide': 'pptx'
                    }[options.documentType.toLowerCase()];

                    if (!fileTypeFromDocType) {
                        window.alert('The "documentType" parameter for the config object is invalid. Please correct it.');
                        return false;
                    }

                    if (typeof options.document.fileType !== 'string' || options.document.fileType === '') {
                        options.document.fileType = fileTypeFromDocType;
                    }
                }

                // 验证文件类型并推断 documentType
                if (typeof options.document.fileType === 'string' && options.document.fileType !== '') {
                    var fileTypeMatch;
                    options.document.fileType = options.document.fileType.toLowerCase();

                    // 正则表达式匹配支持的文件类型
                    fileTypeMatch = /^(?:(xls|xlsx|ods|csv|gsheet|xlsm|xlt|xltm|xltx|fods|ots|xlsb|sxc|et|ett)|(pps|ppsx|ppt|pptx|odp|gslides|pot|potm|potx|ppsm|pptm|fodp|otp|sxi|dps|dpt)|(doc|docx|odt|gdoc|txt|rtf|mht|htm|html|mhtml|epub|docm|dot|dotm|dotx|fodt|ott|fb2|xml|oform|docxf|sxw|stw|wps|wpt|pdf|djvu|xps|oxps))$/.exec(options.document.fileType);

                    if (!fileTypeMatch) {
                        window.alert('The "document.fileType" parameter for the config object is invalid. Please correct it.');
                        return false;
                    }

                    // 根据文件类型推断 documentType
                    if (typeof options.documentType !== 'string' || options.documentType === '') {
                        if (typeof fileTypeMatch[1] === 'string') {
                            options.documentType = 'cell';
                        } else if (typeof fileTypeMatch[2] === 'string') {
                            options.documentType = 'slide';
                        } else if (typeof fileTypeMatch[3] === 'string') {
                            options.documentType = 'word';
                        }
                    }
                }

                // PDF 等格式禁用历史功能
                var pdfMatch = /^(?:(pdf|djvu|xps|oxps))$/.exec(options.document.fileType);
                if (pdfMatch && typeof pdfMatch[1] === 'string') {
                    options.editorConfig.canUseHistory = false;
                }

                // 设置默认文档标题
                if (!options.document.title || options.document.title === '') {
                    options.document.title = 'Unnamed.' + options.document.fileType;
                }

                // 验证或生成文档 key
                if (options.document.key) {
                    if (typeof options.document.key !== 'string') {
                        window.alert('The "document.key" parameter for the config object must be string. Please correct it.');
                        return false;
                    }
                } else {
                    // 生成随机 key
                    options.document.key = 'xxxxxxxxxxxxxxxxxxxx'.replace(/[x]/g, function (char) {
                        return ((Math.random() * 16) | 0).toString(16);
                    });
                }

                // 验证用户 ID 类型
                if (options.editorConfig.user &&
                    options.editorConfig.user.id &&
                    typeof options.editorConfig.user.id === 'number') {
                    options.editorConfig.user.id = options.editorConfig.user.id.toString();
                    console.warn('The "id" parameter for the editorConfig.user object must be a string.');
                }

                // 复制 token 到 document
                options.document.token = options.token;
            }
            return true;
        }

        // 如果配置有效，创建编辑器
        if (placeholderElement && validateConfig()) {
            /**
             * 构建编辑器 URL
             * @param {Object} config - 配置对象
             * @returns {string} 编辑器 URL
             */
            function buildEditorUrl(config) {
                // 获取基础路径
                var extensionUrl = (typeof extensionParams === 'undefined' || extensionParams.url === null)
                    ? null
                    : extensionParams.url + 'apps/';

                var basePath = extensionUrl || (config.type === 'test'
                    ? (function () {
                        var scripts = document.getElementsByTagName('script');
                        for (var i = scripts.length - 1; i >= 0; i--) {
                            var match = scripts[i].src.match(/(.*)apps\/api\/documents\/api.js/i);
                            if (match) {
                                return match[1] + 'test/';
                            }
                        }
                        return '';
                    })()
                    : (function () {
                        var scripts = document.getElementsByTagName('script');
                        for (var i = scripts.length - 1; i >= 0; i--) {
                            var match = scripts[i].src.match(/(.*)api\/documents\/api.js/i);
                            if (match) {
                                return match[1];
                            }
                        }
                        return '';
                    })()
                );

                // 编辑器类型映射
                var editorTypeMap = {
                    'text': 'documenteditor',
                    'text-pdf': 'documenteditor',
                    'spreadsheet': 'spreadsheeteditor',
                    'presentation': 'presentationeditor',
                    'word': 'documenteditor',
                    'cell': 'spreadsheeteditor',
                    'slide': 'presentationeditor',
                    'pdf': 'pdfeditor'
                };

                var editorType = editorTypeMap.word;

                // 确定编辑器类型
                if (typeof config.documentType === 'string') {
                    editorType = editorTypeMap[config.documentType.toLowerCase()];

                    // 桌面版 PDF 文件使用 PDF 编辑器
                    if (config.type === 'desktop' && config.document && typeof config.document.fileType === 'string') {
                        var pdfMatch = /^(?:(pdf|djvu|xps|oxps))$/.exec(config.document.fileType);
                        if (pdfMatch && typeof pdfMatch[1] === 'string') {
                            editorType = editorTypeMap.pdf;
                        }
                    }
                } else if (config.document && typeof config.document.fileType === 'string') {
                    var fileTypeMatch = /^(?:(xls|xlsx|ods|csv|xlst|xlsy|gsheet|xlsm|xlt|xltm|xltx|fods|ots|xlsb)|(pps|ppsx|ppt|pptx|odp|pptt|ppty|gslides|pot|potm|potx|ppsm|pptm|fodp|otp))$/.exec(config.document.fileType);

                    if (fileTypeMatch) {
                        if (typeof fileTypeMatch[1] === 'string') {
                            editorType = editorTypeMap.cell;
                        } else if (typeof fileTypeMatch[2] === 'string') {
                            editorType = editorTypeMap.slide;
                        }
                    }

                    // 桌面版 PDF 文件
                    if (config.type === 'desktop') {
                        var pdfMatch = /^(?:(pdf|djvu|xps|oxps))$/.exec(config.document.fileType);
                        if (pdfMatch && typeof pdfMatch[1] === 'string') {
                            editorType = editorTypeMap.pdf;
                        }
                    }
                }

                basePath += editorType + '/';

                // 确定页面模式
                var pageMode = 'main';
                if (config.type === 'mobile') {
                    pageMode = 'mobile';
                } else if (config.type === 'embedded') {
                    pageMode = 'embed';
                } else if (config.document &&
                           typeof config.document.fileType === 'string' &&
                           config.document.fileType.toLowerCase() === 'oform') {
                    pageMode = 'forms';
                }

                basePath += pageMode;

                // 确定 HTML 文件
                var htmlFile = '/index.html';
                if (config.editorConfig && pageMode !== 'forms') {
                    var customization = config.editorConfig.customization;
                    if (typeof customization === 'object' &&
                        (customization.toolbarNoTabs ||
                         (config.editorConfig.targetApp !== 'desktop' && (customization.loaderName || customization.loaderLogo)))) {
                        htmlFile = '/index_loader.html';
                    } else if (config.editorConfig.mode === 'editdiagram' ||
                               config.editorConfig.mode === 'editmerge' ||
                               config.editorConfig.mode === 'editole') {
                        htmlFile = '/index_internal.html';
                    }
                }

                return basePath + htmlFile;
            }

            /**
             * 构建 URL 查询参数
             * @param {Object} config - 配置对象
             * @returns {string} 查询字符串
             */
            function buildQueryString(config) {
                var queryString = '?_dc=0';

                // 语言参数
                if (config.editorConfig && config.editorConfig.lang) {
                    queryString += '&lang=' + config.editorConfig.lang;
                }

                // 自定义加载器
                if (config.editorConfig && config.editorConfig.targetApp !== 'desktop') {
                    var customization = config.editorConfig.customization;
                    if (typeof customization === 'object' && customization.loaderName) {
                        if (customization.loaderName !== 'none') {
                            queryString += '&customer=' + encodeURIComponent(customization.loaderName);
                        }
                    } else {
                        queryString += '&customer=ONLYOFFICE';
                    }

                    if (typeof customization === 'object') {
                        // 自定义加载器 logo
                        if (customization.loaderLogo && customization.loaderLogo !== '') {
                            queryString += '&logo=' + encodeURIComponent(customization.loaderLogo);
                        }

                        // 自定义头部 logo
                        if (customization.logo) {
                            if (config.type === 'embedded' &&
                                (customization.logo.image || customization.logo.imageEmbedded)) {
                                queryString += '&headerlogo=' + encodeURIComponent(
                                    customization.logo.image || customization.logo.imageEmbedded
                                );
                            } else if (config.type !== 'embedded' &&
                                       (customization.logo.image || customization.logo.imageDark)) {
                                if (customization.logo.image) {
                                    queryString += '&headerlogo=' + encodeURIComponent(customization.logo.image);
                                }
                                if (customization.logo.imageDark) {
                                    queryString += '&headerlogodark=' + encodeURIComponent(customization.logo.imageDark);
                                }
                            }
                        }
                    }
                }

                // 内部模式标志
                if (config.editorConfig &&
                    (config.editorConfig.mode === 'editdiagram' ||
                     config.editorConfig.mode === 'editmerge' ||
                     config.editorConfig.mode === 'editole')) {
                    queryString += '&internal=true';
                }

                // 框架编辑器 ID
                if (config.frameEditorId) {
                    queryString += '&frameEditorId=' + config.frameEditorId;
                }

                // 查看模式
                var pdfMatch = /^(?:(pdf))$/.exec(config.document.fileType);
                if (!(pdfMatch && typeof pdfMatch[1] === 'string')) {
                    if ((config.editorConfig && config.editorConfig.mode === 'view') ||
                        (config.document && config.document.permissions &&
                         config.document.permissions.edit === false &&
                         !config.document.permissions.review)) {
                        queryString += '&mode=view';
                    }
                }

                // 紧凑头部
                if (config.editorConfig &&
                    config.editorConfig.customization &&
                    config.editorConfig.customization.compactHeader) {
                    queryString += '&compact=true';
                }

                // 隐藏工具栏
                if (config.editorConfig &&
                    config.editorConfig.customization &&
                    config.editorConfig.customization.toolbar === false) {
                    queryString += '&toolbar=false';
                }

                // 父窗口源
                if (config.parentOrigin) {
                    queryString += '&parentOrigin=' + config.parentOrigin;
                }

                // UI 主题
                if (config.editorConfig &&
                    config.editorConfig.customization &&
                    config.editorConfig.customization.uiTheme) {
                    queryString += '&uitheme=' + config.editorConfig.customization.uiTheme;
                }

                // 文档和配置参数
                queryString += '&_document=' + encodeURIComponent(JSON.stringify(config.document));
                queryString += '&_config=' + encodeURIComponent(JSON.stringify(config.editorConfig));

                return queryString;
            }

            /**
             * 创建 iframe 元素
             * @param {Object} config - 配置对象
             * @returns {HTMLIFrameElement} iframe 元素
             */
            function createIframe(config) {
                var iframe = document.createElement('iframe');

                // 设置 iframe src
                iframe.src = buildEditorUrl(config) + buildQueryString(config);

                // 设置 iframe 属性
                iframe.width = config.width;
                iframe.height = config.height;
                iframe.align = 'top';
                iframe.frameBorder = 0;
                iframe.name = 'frameEditor';

                // 设置标题
                if (config.title && typeof config.title === 'string') {
                    iframe.title = config.title;
                }

                // 允许全屏
                iframe.allowFullscreen = true;
                iframe.setAttribute('allowfullscreen', '');
                iframe.setAttribute('onmousewheel', '');
                iframe.setAttribute('allow', 'autoplay; camera; microphone; display-capture; clipboard-write;');

                // 移动端特殊样式
                if (config.type === 'mobile') {
                    iframe.style.position = 'fixed';
                    iframe.style.overflow = 'hidden';
                    document.body.style.overscrollBehaviorY = 'contain';
                }

                return iframe;
            }

            // 创建 iframe
            iframeElement = createIframe(options);

            // 嵌入模式初始化 Worker
            if (options.editorConfig.customization &&
                options.editorConfig.customization.integrationMode === 'embed' &&
                window.AscEmbed &&
                window.AscEmbed.initWorker) {
                window.AscEmbed.initWorker(iframeElement);
            }

            // 设置 frame 源
            if (iframeElement.src) {
                var urlParts = iframeElement.src.split('/');
                this.frameOrigin = urlParts[0] + '//' + urlParts[2];
            }

            // 替换占位符元素
            if (placeholderElement.parentNode) {
                placeholderElement.parentNode.replaceChild(iframeElement, placeholderElement);
            }

            // 拦截编辑器 iframe 的 postMessage，添加日志
            if (iframeElement && iframeElement.contentWindow) {
                var originalPostMessage = iframeElement.contentWindow.postMessage;
                iframeElement.contentWindow.postMessage = function(message, targetOrigin) {
                    console.log('[Editor iframe postMessage] 消息被发送到编辑器');
                    console.log('[Editor iframe postMessage] 消息内容:', message);
                    console.log('[Editor iframe postMessage] targetOrigin:', targetOrigin);
                    var result = originalPostMessage.apply(this, arguments);
                    console.log('[Editor iframe postMessage] postMessage 调用完成');
                    return result;
                };
                
                // 监听编辑器 iframe 接收到的消息（通过代理 window.addEventListener）
                try {
                    // 在 iframe 加载完成后注入日志代码
                    iframeElement.onload = function() {
                        try {
                            var iframeDoc = iframeElement.contentDocument || iframeElement.contentWindow.document;
                            var script = iframeDoc.createElement('script');
                            script.textContent = `
                                (function() {
                                    var originalAddEventListener = window.addEventListener;
                                    window.addEventListener = function(type, listener, options) {
                                        if (type === 'message') {
                                            var wrappedListener = function(event) {
                                                console.log('[Editor iframe message listener] 收到消息事件');
                                                console.log('[Editor iframe message listener] event.data:', event.data);
                                                console.log('[Editor iframe message listener] event.origin:', event.origin);
                                                return listener.call(this, event);
                                            };
                                            return originalAddEventListener.call(this, type, wrappedListener, options);
                                        }
                                        return originalAddEventListener.call(this, type, listener, options);
                                    };
                                })();
                            `;
                            iframeDoc.head.appendChild(script);
                            console.log('[Editor iframe] 消息监听日志已注入');
                        } catch (e) {
                            console.warn('[Editor iframe] 无法注入消息监听日志（可能是跨域问题）:', e);
                        }
                    };
                } catch (e) {
                    console.warn('[Editor iframe] 无法设置消息监听:', e);
                }
            }

            // 创建消息调度器
            var messageDispatcher = new MessageDispatcher(function (eventData) {
                if (eventData) {
                    // 处理外部插件消息
                    if (eventData.type === 'onExternalPluginMessage') {
                        sendCommand(eventData);
                    }
                    // 转发外部插件回调消息
                    else if (window.parent !== window && eventData.type === 'onExternalPluginMessageCallback') {
                        postMessage(window.parent, eventData);
                    }
                    // 处理来自编辑器的事件
                    else if (eventData.frameEditorId === placeholderId) {
                        var eventHandler = (options.events || {})[eventData.event];

                        if (eventData.event === 'onRequestEditRights' && !eventHandler) {
                            applyEditRights(false, "handler isn't defined");
                        } else {
                            // onAppReady 事件处理
                            if (eventData.event === 'onAppReady') {
                                // 移动端焦点处理
                                if (options.type === 'mobile') {
                                    document.body.onfocus = function (e) {
                                        setTimeout(function () {
                                            iframeElement.contentWindow.focus();
                                            sendCommand({ command: 'resetFocus', data: {} });
                                        }, 10);
                                    };
                                }

                                attachMouseEvents();

                                // 初始化编辑器配置
                                if (options.editorConfig) {
                                    initEditor(options.editorConfig);
                                }
                                // 打开文档
                                if (options.document) {
                                    openDocument(options.document);
                                }
                            }

                            // 调用事件处理器
                            if (eventHandler && typeof eventHandler === 'function') {
                                eventHandler.call(self, { target: self, data: eventData.data });
                            }
                        }
                    }
                }
            }, this);
        }

        /**
         * 向编辑器发送命令
         * @param {Object} command - 命令对象
         */
        var sendCommand = function (command) {
            if (iframeElement && iframeElement.contentWindow) {
                postMessage(iframeElement.contentWindow, command);
            }
        };

        /**
         * 初始化编辑器配置
         * @param {Object} config - 编辑器配置
         */
        var initEditor = function (config) {
            sendCommand({ command: 'init', data: { config: config } });
        };

        /**
         * 打开文档
         * @param {Object} doc - 文档对象
         */
        var openDocument = function (doc) {
            sendCommand({ command: 'openDocument', data: { doc: doc } });
        };

        /**
         * 应用编辑权限
         * @param {boolean} allowed - 是否允许编辑
         * @param {string} message - 消息
         */
        var applyEditRights = function (allowed, message) {
            sendCommand({ command: 'applyEditRights', data: { allowed: allowed, message: message } });
        };

        /**
         * 处理鼠标事件
         * @param {MouseEvent} event - 鼠标事件
         */
        var processMouseEvent = function (event) {
            var rect = iframeElement.getBoundingClientRect();
            var mouseData = {
                type: event.type,
                x: event.x - rect.left,
                y: event.y - rect.top,
                event: event
            };
            sendCommand({ command: 'processMouse', data: mouseData });
        };

        // ========== 公共 API 方法 ==========

        return {
            /**
             * 显示消息
             * @param {string} title - 标题
             * @param {string} message - 消息内容
             */
            showMessage: function (title, message) {
                sendCommand({ command: 'showMessage', data: { msg: message || title } });
            },

            /**
             * 处理保存结果
             * @param {boolean} result - 保存结果
             * @param {string} message - 消息
             */
            processSaveResult: function (result, message) {
                sendCommand({ command: 'processSaveResult', data: { result: result, message: message } });
            },

            /**
             * 处理权限变更
             * @param {boolean} enabled - 是否启用
             * @param {string} message - 消息
             */
            processRightsChange: function (enabled, message) {
                sendCommand({ command: 'processRightsChange', data: { enabled: enabled, message: message } });
            },

            /**
             * 拒绝编辑权限
             * @param {string} message - 拒绝原因
             */
            denyEditingRights: function (message) {
                sendCommand({ command: 'processRightsChange', data: { enabled: false, message: message } });
            },

            /**
             * 刷新历史记录
             * @param {Object} data - 历史数据
             * @param {string} message - 消息
             */
            refreshHistory: function (data, message) {
                sendCommand({ command: 'refreshHistory', data: { data: data, message: message } });
            },

            /**
             * 设置历史数据
             * @param {Object} data - 历史数据
             * @param {string} message - 消息
             */
            setHistoryData: function (data, message) {
                sendCommand({ command: 'setHistoryData', data: { data: data, message: message } });
            },

            /**
             * 设置邮箱地址
             * @param {Object} data - 邮箱数据
             */
            setEmailAddresses: function (data) {
                sendCommand({ command: 'setEmailAddresses', data: { data: data } });
            },

            /**
             * 设置操作链接
             * @param {string} url - 链接 URL
             */
            setActionLink: function (url) {
                sendCommand({ command: 'setActionLink', data: { url: url } });
            },

            /**
             * 处理邮件合并
             * @param {boolean} enabled - 是否启用
             * @param {string} message - 消息
             */
            processMailMerge: function (enabled, message) {
                sendCommand({ command: 'processMailMerge', data: { enabled: enabled, message: message } });
            },

            /**
             * 下载文档
             * @param {Object} data - 下载参数
             */
            downloadAs: function (data) {
                sendCommand({ command: 'downloadAs', data: data });
            },

            /**
             * 发送服务命令
             * @param {string} command - 命令名称
             * @param {Object} data - 命令数据
             */
            serviceCommand: function (command, data) {
                sendCommand({ command: 'internalCommand', data: { command: command, data: data } });
            },

            /**
             * 绑定鼠标事件
             */
            attachMouseEvents: attachMouseEvents,

            /**
             * 解绑鼠标事件
             */
            detachMouseEvents: detachMouseEvents,

            /**
             * 销毁编辑器
             */
            destroyEditor: function () {
                var placeholder = document.createElement('div');
                placeholder.setAttribute('id', placeholderId);

                if (iframeElement) {
                    if (messageDispatcher) {
                        messageDispatcher.unbindEvents();
                    }
                    detachMouseEvents();
                    if (iframeElement.parentNode) {
                        iframeElement.parentNode.replaceChild(placeholder, iframeElement);
                    }
                }
            },

            /**
             * 设置用户列表
             * @param {Object} data - 用户数据
             */
            setUsers: function (data) {
                sendCommand({ command: 'setUsers', data: data });
            },

            /**
             * 显示共享设置
             * @param {Object} data - 共享数据
             */
            showSharingSettings: function (data) {
                sendCommand({ command: 'showSharingSettings', data: data });
            },

            /**
             * 设置共享设置
             * @param {Object} data - 共享设置
             */
            setSharingSettings: function (data) {
                sendCommand({ command: 'setSharingSettings', data: data });
            },

            /**
             * 插入图片
             * @param {Object} data - 图片数据
             */
            insertImage: function (data) {
                sendCommand({ command: 'insertImage', data: data });
            },

            /**
             * 设置邮件合并收件人
             * @param {Object} data - 收件人数据
             */
            setMailMergeRecipients: function (data) {
                sendCommand({ command: 'setMailMergeRecipients', data: data });
            },

            /**
             * 设置修订文件
             * @param {Object} data - 修订文件数据
             */
            setRevisedFile: function (data) {
                sendCommand({ command: 'setRevisedFile', data: data });
            },

            /**
             * 设置收藏状态
             * @param {Object} data - 收藏数据
             */
            setFavorite: function (data) {
                sendCommand({ command: 'setFavorite', data: data });
            },

            /**
             * 请求关闭编辑器
             * @param {Object} data - 关闭数据
             */
            requestClose: function (data) {
                sendCommand({ command: 'requestClose', data: data });
            },

            /**
             * 获取焦点
             * @param {Object} data - 焦点数据
             */
            grabFocus: function (data) {
                setTimeout(function () {
                    sendCommand({ command: 'grabFocus', data: data });
                }, 10);
            },

            /**
             * 失去焦点
             * @param {Object} data - 焦点数据
             */
            blurFocus: function (data) {
                sendCommand({ command: 'blurFocus', data: data });
            },

            /**
             * 设置引用数据
             * @param {Object} data - 引用数据
             */
            setReferenceData: function (data) {
                sendCommand({ command: 'setReferenceData', data: data });
            },

            /**
             * 设置请求的文档
             * @param {Object} data - 文档数据
             */
            setRequestedDocument: function (data) {
                sendCommand({ command: 'setRequestedDocument', data: data });
            },

            /**
             * 设置请求的电子表格
             * @param {Object} data - 电子表格数据
             */
            setRequestedSpreadsheet: function (data) {
                sendCommand({ command: 'setRequestedSpreadsheet', data: data });
            },

            /**
             * 设置引用源
             * @param {Object} data - 引用源数据
             */
            setReferenceSource: function (data) {
                sendCommand({ command: 'setReferenceSource', data: data });
            },

            /**
             * 发送命令到编辑器
             * @param {Object} command - 命令对象
             */
            sendCommand: sendCommand
        };
    };

    /**
     * 默认配置
     */
    DocsAPI.DocEditor.defaultConfig = {
        type: 'desktop',
        width: '100%',
        height: '100%',
        editorConfig: {
            lang: 'en',
            canCoAuthoring: true,
            customization: {
                about: true,
                feedback: false
            }
        }
    };

    /**
     * 获取 API 版本
     * @returns {string} 版本号
     */
    DocsAPI.DocEditor.version = function () {
        return '7.4.1';
    };

})((window.DocsAPI = window.DocsAPI || {}), window, document);
