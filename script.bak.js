

  const isOptedOut = localStorage.getItem('user_opted_out_tracking') === 'true';
  
  if (!isOptedOut) {
    const adobeScript = document.createElement('script');
    window.pageTitleMap = [{
      slug: "/",
      label:"Home",
    }, {
      slug: "/how-it-works",
      label:"How-it-works",
    }, {
      slug: "/testimonials",
      label: "Testimonials",
    }, {
      slug: "/refer-a-business",
      label:"Refer-a-business",
    }, {
      slug: "/privacy-notice",
      label:"Privacy-notice",
    }, {
      slug: "/site-terms",
      label:"Site-terms",
    }, {
      slug: "/success",
      label:"Registration-success",
    }, {
      slug: "/error",
      label:"Error",
    }, {
      slug: "/redirect",
      label:"Redirecting",
    }, {
      slug: "/form-handler",
      label:"Form-handler",
    }];
    window.getPageLabel = (slug) => `US-HD-${window.pageTitleMap.find(page => page.slug === slug).label || (slug.charAt(1).toUpperCase() + slug.slice(2))}`;

    adobeScript.src = 'https://assets.adobedtm.com/81f295eb9af2/de4155443530/launch-57ad15cabe1a.min.js';
    adobeScript.async = false;
    adobeScript.id = 'adobeAnalyticsScript';
    document.head.appendChild(adobeScript);
  
    function checkLocation(element) {
      if (element.closest('header')) {
        return 'header';
      } else if (element.closest('footer')) {
        return 'footer';
      } else if (element.closest('main')) {
        return 'main';
      } else {
        return 'content';
      }
    }
  
    function pushAdobeEvents() {
      // 1. Tracks page load
      const params = new URLSearchParams(window.location.search);
      const previousPageReferrer = params.get('referrerPage');
      const previousPageName = previousPageReferrer || localStorage.getItem('previousPageName') || '';
      const currentPageName = document.title;
  
      localStorage.setItem('previousPageName', currentPageName);
  
      window.adobeDataLayer.push({
        event: 'pageLoad',
        pageLoadTime: Math.round(performance.now()),
        web: {
          webReferrer: {
            URL: document.referrer,
          },
          webPageDetails: {
            URL: document.URL,
            name: window.getPageLabel(window.location.pathname),
            domain: document.domain,
            country: 'US',
            previousPage: previousPageName,
            language: 'en-US',
            timestamp: Math.floor(Date.now() / 1000).toString(),
            siteSection: document.location.pathname === '/' ? 'home' : document.location.pathname.split('/')[1],
          },
        },
      });
  
      // 2. Tracks Clicks
      //a. Downloads
      //Please tag any downloads with data-aa-role="download"
      document.querySelectorAll('a[data-aa-role="download"]').forEach((element) => {
        element.addEventListener('click', (event) => {
          const el = event.currentTarget;
          const fileType = el.href.match(/\.([^./\\]+)$/)[1];
  
          window.adobeDataLayer.push({
            event: 'downloadClick',
            _amazonlastmile: {
              fileInfo: {
                fileName: el.href,
                fileType,
              },
            },
            web: {
              webPageDetails: {
                URL: document.URL,
            name: window.getPageLabel(window.location.pathname),
                timestamp: Math.floor(Date.now() / 1000).toString(),
              },
              webInteraction: {
                type: 'downlaod',
                URL: el.href || '',
                name: el.innerText,
              },
            },
          });
        });
      });
  
      //b. CTA click
      //Please tag any buttons with data-aa-role="cta"
      document.querySelectorAll('a[data-aa-role="cta"], [type="submit"]').forEach((element) => {
        element.addEventListener('click', (event) => {
          const el = event.currentTarget;
  
          window.adobeDataLayer.push({
            event: 'ctaClick',
            _amazonlastmile: {
              ctaInfo: {
                ctaName: el.innerText,
                ctaLocation: checkLocation(el),
              },
            },
            web: {
              webPageDetails: {
                URL: document.URL,
            name: window.getPageLabel(window.location.pathname),
                timestamp: Math.floor(Date.now() / 1000).toString(),
              },
              webInteraction: {
                type: 'other',
                URL: el.href || '',
                name: el.innerText,
              },
            },
          });
        });
      });
    
      // c. Link click
      //Please tag anything that looks like a link with data-aa-role="cta"
      document.querySelectorAll('a:not([data-aa-role="cta"], [data-aa-role="download"])').forEach((element) => {
        element.addEventListener('click', (event) => {
          const el = event.currentTarget;
  
          window.adobeDataLayer.push({
            event: 'linkClick',
            _amazonlastmile: {
              linkInfo: {
                linkName: el.innerText,
                linkLocation: checkLocation(el),
              },
            },
            web: {
              webPageDetails: {
                URL: document.URL,
            name: window.getPageLabel(window.location.pathname),
                timestamp: Math.floor(Date.now() / 1000).toString(),
              },
              webInteraction: {
                type: 'other',
                URL: el.href || '',
                name: el.innerText,
              },
            },
          });
        });
      });
  
      // d. Accordion click
      document.querySelectorAll('details').forEach((element) => {
        element.addEventListener('click', (event) => {
          const el = event.currentTarget;
          const name = el.querySelector('summary').innerText;
          const container = el.closest('section').id;
  
          window.adobeDataLayer.push({
            event: 'linkClick',
            _amazonlastmile: {
              linkInfo: {
                linkName: container,
                accordionClick: 1,
                linkLocation: checkLocation(el),
                faqName: name,
              },
            },
            web: {
              webPageDetails: {
                URL: document.URL,
                name: window.getPageLabel(window.location.pathname),
                timestamp: Math.floor(Date.now() / 1000).toString(),
              },
              webInteraction: {
                name,
                type: 'other',
                URL: window.location.href,
              },
            },
          });
        });
      });
  
      // 3. Tracks Form Inputs (Text, Textarea)
      window.formStartTimes = new WeakMap();
      window.onFormStart = (form, eventName) => {
        if (form && !window.formStartTimes.has(form)) {
          window.formStartTimes.set(form, Date.now());
  
          window.adobeDataLayer.push({
            event: 'formStart',
            _amazonlastmile: {
              formInfo: {
                formName: eventName,
              },
            },
            web: {
              webPageDetails: {
                URL: document.URL,
                name: window.getPageLabel(window.location.pathname),
                timestamp: Math.floor(Date.now() / 1000).toString(),
              },
            },
          });
        }
      };
  
      // document.querySelectorAll('form input, form textarea').forEach((input) => {
      //   input.addEventListener('blur', (event) => {
      //     const el = event.currentTarget;
      //     let elementName = el.name || el.id;
      //     let elementValue = el.value;
      //     const sectionName = el.closest('fieldset')?.querySelector('h2, h3, h4, h5, h6')?.innerText || el.form?.name || el.form?.id;
      //     const isEmailField = el.type === 'email' || elementName.toLowerCase().includes('email');
      //     const errorMessage = el.validationMessage;
      //     const formName = el.closest('form').dataset.aaTag;
  
      //     if (isEmailField && elementValue) {
      //       elementName = 'prospectID';
      //       elementValue = window.sha256(elementValue);
      //     }
  
      //     if (!errorMessage) {
      //       window.adobeDataLayer.push({
      //         event: 'formInteraction',
      //         _amazonlastmile: {
      //           formInfo: {
      //             formName,
      //           },
      //         },
      //         web: {
      //           webPageDetails: {
      //             URL: document.URL,
      //             name: window.getPageLabel(window.location.pathname),
      //             language: window.navigator.language,
      //             timestamp: Math.floor(Date.now() / 1000).toString(),
      //           },
      //           formInteraction: {
      //             action: 'inputInteraction',
      //             name: elementName,
      //             value: elementValue,
      //             section: sectionName,
      //           },
      //         },
      //       });
      //     }
      //   });
      // });
  
      // 4. Tracks Select Dropdowns
      document.querySelectorAll('select').forEach((select) => {
        select.addEventListener('input', (event) => {
          const el = event.currentTarget;
          const formName = el.closest('form').dataset.aaTag;
  
          window.adobeDataLayer.push({
            event: 'formDropdownSelection',
            _amazonlastmile: {
              formInfo: {
                formName,
                formDropdownSelection: el.value,
              },
            },
            web: {
              webPageDetails: {
                URL: document.URL,
                name: window.getPageLabel(window.location.pathname),
                timestamp: Math.floor(Date.now() / 1000).toString(),
              },
            },
          });
        });
      });
  
      // 5. Scroll Depth Tracking
      const milestones = [25, 50, 75, 100];
      const triggered = new Set();
      let isThrottled = false;
  
      const handleScroll = () => {
        if (isThrottled) return;
        isThrottled = true;
  
        setTimeout(() => {
          const scrollTop = window.scrollY || document.documentElement.scrollTop;
          const docHeight = document.documentElement.scrollHeight;
          const winHeight = window.innerHeight;
  
          const scrollPercent = (scrollTop / (docHeight - winHeight)) * 100;
  
          milestones.forEach((point) => {
            if (scrollPercent >= point && !triggered.has(point)) {
              triggered.add(point);
              if (window.adobeDataLayer) {
                window.adobeDataLayer.push({
                  event: `scrollReach${point}`,
                  _amazonlastmile: {
                    scrollInfo: {
                      depth: point,
                    },
                  },
                  web: {
                    webPageDetails: {
                      URL: document.URL,
                      name: window.getPageLabel(window.location.pathname),
                      timestamp: Math.floor(Date.now() / 1000).toString(),
                    },
                  },
                });
              }
            }
          });
  
          if (triggered.has(100)) {
            window.removeEventListener('scroll', handleScroll);
          }
  
          isThrottled = false;
        }, 150);
      };
  
      window.addEventListener('scroll', handleScroll);
  
      // 6. Video Tracking
      function sendVideoEvent(video, action, additionalData = {}) {
        const videoSrc = video.currentSrc || video.src;
  
        if (window.adobeDataLayer) {
          window.adobeDataLayer.push({
            event: `video${action}`,
            _amazonlastmile: {
              videoInfo: {
                videoName: videoSrc.split('/').pop(),
                ...additionalData,
              },
            },
            web: {
              webPageDetails: {
                URL: document.URL,
                name: window.getPageLabel(window.location.pathname),
                timestamp: Math.floor(Date.now() / 1000).toString(),
              },
            },
          });
        }
      }
  
      document.querySelectorAll('video').forEach((video) => {
        video.playedMilestones = {
          p25: false,
          p50: false,
          p75: false,
        };
  
        // a. Start Event
        video.addEventListener('play', () => {
          sendVideoEvent(video, 'Start');
        });
  
        // b. Pause Event
        video.addEventListener('pause', () => {
          if (video.currentTime !== video.duration) {
            sendVideoEvent(video, 'Pause');
          }
        });
  
        // c. Complete Event
        video.addEventListener('ended', () => {
          sendVideoEvent(video, 'Complete', {
            videoTime: Math.round(video.currentTime),
          });
        });
  
        // d. Progress Milestones (25, 50, 75)
        video.addEventListener('timeupdate', () => {
          const progress = (video.currentTime / video.duration) * 100;
  
          if (progress >= 25 && !video.playedMilestones.p25) {
            sendVideoEvent(video, 'Viewed25', {
              videoTime: Math.round(video.currentTime),
            });
            video.playedMilestones.p25 = true;
          }
          if (progress >= 50 && !video.playedMilestones.p50) {
            sendVideoEvent(video, 'Viewed50', {
              videoTime: Math.round(video.currentTime),
            });
            video.playedMilestones.p50 = true;
          }
          if (progress >= 75 && !video.playedMilestones.p75) {
            sendVideoEvent(video, 'Viewed75', {
              videoTime: Math.round(video.currentTime),
            });
            video.playedMilestones.p75 = true;
          }
        });
      });
    }
  
    const checkAdobeLoaded = setInterval(function() {
      if (window._satellite) {
        clearInterval(checkAdobeLoaded);
        pushAdobeEvents();
        _satellite.pageBottom();
      }
    }, 50);
  }
</script>