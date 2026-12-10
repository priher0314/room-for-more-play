
var Module;

if (typeof Module === 'undefined') Module = eval('(function() { try { return Module || {} } catch(e) { return {} } })()');

if (!Module.expectedDataFileDownloads) {
  Module.expectedDataFileDownloads = 0;
  Module.finishedDataFileDownloads = 0;
}
Module.expectedDataFileDownloads++;
(function() {
 var loadPackage = function(metadata) {

  var PACKAGE_PATH;
  if (typeof window === 'object') {
    PACKAGE_PATH = window['encodeURIComponent'](window.location.pathname.toString().substring(0, window.location.pathname.toString().lastIndexOf('/')) + '/');
  } else if (typeof location !== 'undefined') {
      // worker
      PACKAGE_PATH = encodeURIComponent(location.pathname.toString().substring(0, location.pathname.toString().lastIndexOf('/')) + '/');
    } else {
      throw 'using preloaded data can only be done on a web page or in a web worker';
    }
    var PACKAGE_NAME = 'game.data';
    var REMOTE_PACKAGE_BASE = 'game.data';
    if (typeof Module['locateFilePackage'] === 'function' && !Module['locateFile']) {
      Module['locateFile'] = Module['locateFilePackage'];
      Module.printErr('warning: you defined Module.locateFilePackage, that has been renamed to Module.locateFile (using your locateFilePackage for now)');
    }
    var REMOTE_PACKAGE_NAME = typeof Module['locateFile'] === 'function' ?
    Module['locateFile'](REMOTE_PACKAGE_BASE) :
    ((Module['filePackagePrefixURL'] || '') + REMOTE_PACKAGE_BASE);

    var REMOTE_PACKAGE_SIZE = metadata.remote_package_size;
    var PACKAGE_UUID = metadata.package_uuid;

    function fetchRemotePackage(packageName, packageSize, callback, errback) {
      var xhr = new XMLHttpRequest();
      xhr.open('GET', packageName, true);
      xhr.responseType = 'arraybuffer';
      xhr.onprogress = function(event) {
        var url = packageName;
        var size = packageSize;
        if (event.total) size = event.total;
        if (event.loaded) {
          if (!xhr.addedTotal) {
            xhr.addedTotal = true;
            if (!Module.dataFileDownloads) Module.dataFileDownloads = {};
            Module.dataFileDownloads[url] = {
              loaded: event.loaded,
              total: size
            };
          } else {
            Module.dataFileDownloads[url].loaded = event.loaded;
          }
          var total = 0;
          var loaded = 0;
          var num = 0;
          for (var download in Module.dataFileDownloads) {
            var data = Module.dataFileDownloads[download];
            total += data.total;
            loaded += data.loaded;
            num++;
          }
          total = Math.ceil(total * Module.expectedDataFileDownloads/num);
          if (Module['setStatus']) Module['setStatus']('Downloading data... (' + loaded + '/' + total + ')');
        } else if (!Module.dataFileDownloads) {
          if (Module['setStatus']) Module['setStatus']('Downloading data...');
        }
      };
      xhr.onerror = function(event) {
        throw new Error("NetworkError for: " + packageName);
      }
      xhr.onload = function(event) {
        if (xhr.status == 200 || xhr.status == 304 || xhr.status == 206 || (xhr.status == 0 && xhr.response)) { // file URLs can return 0
          var packageData = xhr.response;
          callback(packageData);
        } else {
          throw new Error(xhr.statusText + " : " + xhr.responseURL);
        }
      };
      xhr.send(null);
    };

    function handleError(error) {
      console.error('package error:', error);
    };

    function runWithFS() {

      function assert(check, msg) {
        if (!check) throw msg + new Error().stack;
      }
      Module['FS_createPath']("/", "assets", true, true);
      Module['FS_createPath']("/assets", "fonts", true, true);
      Module['FS_createPath']("/", "data", true, true);
      Module['FS_createPath']("/data", "contracts", true, true);
      Module['FS_createPath']("/data", "customers", true, true);
      Module['FS_createPath']("/data", "economy", true, true);
      Module['FS_createPath']("/data", "furniture", true, true);
      Module['FS_createPath']("/data", "items", true, true);
      Module['FS_createPath']("/data", "localization", true, true);
      Module['FS_createPath']("/data", "rooms", true, true);
      Module['FS_createPath']("/data", "upgrades", true, true);
      Module['FS_createPath']("/", "src", true, true);
      Module['FS_createPath']("/src", "audio", true, true);
      Module['FS_createPath']("/src", "core", true, true);
      Module['FS_createPath']("/src", "rendering", true, true);
      Module['FS_createPath']("/src", "scenes", true, true);
      Module['FS_createPath']("/src", "systems", true, true);
      Module['FS_createPath']("/src", "ui", true, true);
      Module['FS_createPath']("/src", "utils", true, true);

      function DataRequest(start, end, crunched, audio) {
        this.start = start;
        this.end = end;
        this.crunched = crunched;
        this.audio = audio;
      }
      DataRequest.prototype = {
        requests: {},
        open: function(mode, name) {
          this.name = name;
          this.requests[name] = this;
          Module['addRunDependency']('fp ' + this.name);
        },
        send: function() {},
        onload: function() {
          var byteArray = this.byteArray.subarray(this.start, this.end);

          this.finish(byteArray);

        },
        finish: function(byteArray) {
          var that = this;

        Module['FS_createDataFile'](this.name, null, byteArray, true, true, true); // canOwn this data in the filesystem, it is a slide into the heap that will never change
        Module['removeRunDependency']('fp ' + that.name);

        this.requests[this.name] = null;
      }
    };

    var files = metadata.files;
    for (i = 0; i < files.length; ++i) {
      new DataRequest(files[i].start, files[i].end, files[i].crunched, files[i].audio).open('GET', files[i].filename);
    }


    var indexedDB; try { indexedDB = window.indexedDB || window.mozIndexedDB || window.webkitIndexedDB || window.msIndexedDB; } catch (e) { indexedDB = undefined; }
    var IDB_RO = "readonly";
    var IDB_RW = "readwrite";
    var DB_NAME = "EM_PRELOAD_CACHE";
    var DB_VERSION = 1;
    var METADATA_STORE_NAME = 'METADATA';
    var PACKAGE_STORE_NAME = 'PACKAGES';
    function openDatabase(callback, errback) {
      try {
        var openRequest = indexedDB.open(DB_NAME, DB_VERSION);
      } catch (e) {
        return errback(e);
      }
      openRequest.onupgradeneeded = function(event) {
        var db = event.target.result;

        if(db.objectStoreNames.contains(PACKAGE_STORE_NAME)) {
          db.deleteObjectStore(PACKAGE_STORE_NAME);
        }
        var packages = db.createObjectStore(PACKAGE_STORE_NAME);

        if(db.objectStoreNames.contains(METADATA_STORE_NAME)) {
          db.deleteObjectStore(METADATA_STORE_NAME);
        }
        var metadata = db.createObjectStore(METADATA_STORE_NAME);
      };
      openRequest.onsuccess = function(event) {
        var db = event.target.result;
        callback(db);
      };
      openRequest.onerror = function(error) {
        errback(error);
      };
    };

    /* Check if there's a cached package, and if so whether it's the latest available */
    function checkCachedPackage(db, packageName, callback, errback) {
      var transaction = db.transaction([METADATA_STORE_NAME], IDB_RO);
      var metadata = transaction.objectStore(METADATA_STORE_NAME);

      var getRequest = metadata.get("metadata/" + packageName);
      getRequest.onsuccess = function(event) {
        var result = event.target.result;
        if (!result) {
          return callback(false);
        } else {
          return callback(PACKAGE_UUID === result.uuid);
        }
      };
      getRequest.onerror = function(error) {
        errback(error);
      };
    };

    function fetchCachedPackage(db, packageName, callback, errback) {
      var transaction = db.transaction([PACKAGE_STORE_NAME], IDB_RO);
      var packages = transaction.objectStore(PACKAGE_STORE_NAME);

      var getRequest = packages.get("package/" + packageName);
      getRequest.onsuccess = function(event) {
        var result = event.target.result;
        callback(result);
      };
      getRequest.onerror = function(error) {
        errback(error);
      };
    };

    function cacheRemotePackage(db, packageName, packageData, packageMeta, callback, errback) {
      var transaction_packages = db.transaction([PACKAGE_STORE_NAME], IDB_RW);
      var packages = transaction_packages.objectStore(PACKAGE_STORE_NAME);

      var putPackageRequest = packages.put(packageData, "package/" + packageName);
      putPackageRequest.onsuccess = function(event) {
        var transaction_metadata = db.transaction([METADATA_STORE_NAME], IDB_RW);
        var metadata = transaction_metadata.objectStore(METADATA_STORE_NAME);
        var putMetadataRequest = metadata.put(packageMeta, "metadata/" + packageName);
        putMetadataRequest.onsuccess = function(event) {
          callback(packageData);
        };
        putMetadataRequest.onerror = function(error) {
          errback(error);
        };
      };
      putPackageRequest.onerror = function(error) {
        errback(error);
      };
    };

    function processPackageData(arrayBuffer) {
      Module.finishedDataFileDownloads++;
      assert(arrayBuffer, 'Loading data file failed.');
      assert(arrayBuffer instanceof ArrayBuffer, 'bad input to processPackageData');
      var byteArray = new Uint8Array(arrayBuffer);
      var curr;

        // copy the entire loaded file into a spot in the heap. Files will refer to slices in that. They cannot be freed though
        // (we may be allocating before malloc is ready, during startup).
        if (Module['SPLIT_MEMORY']) Module.printErr('warning: you should run the file packager with --no-heap-copy when SPLIT_MEMORY is used, otherwise copying into the heap may fail due to the splitting');
        var ptr = Module['getMemory'](byteArray.length);
        Module['HEAPU8'].set(byteArray, ptr);
        DataRequest.prototype.byteArray = Module['HEAPU8'].subarray(ptr, ptr+byteArray.length);

        var files = metadata.files;
        for (i = 0; i < files.length; ++i) {
          DataRequest.prototype.requests[files[i].filename].onload();
        }
        Module['removeRunDependency']('datafile_game.data');

      };
      Module['addRunDependency']('datafile_game.data');

      if (!Module.preloadResults) Module.preloadResults = {};

      function preloadFallback(error) {
        console.error(error);
        console.error('falling back to default preload behavior');
        fetchRemotePackage(REMOTE_PACKAGE_NAME, REMOTE_PACKAGE_SIZE, processPackageData, handleError);
      };

      openDatabase(
        function(db) {
          checkCachedPackage(db, PACKAGE_PATH + PACKAGE_NAME,
            function(useCached) {
              Module.preloadResults[PACKAGE_NAME] = {fromCache: useCached};
              if (useCached) {
                console.info('loading ' + PACKAGE_NAME + ' from cache');
                fetchCachedPackage(db, PACKAGE_PATH + PACKAGE_NAME, processPackageData, preloadFallback);
              } else {
                console.info('loading ' + PACKAGE_NAME + ' from remote');
                fetchRemotePackage(REMOTE_PACKAGE_NAME, REMOTE_PACKAGE_SIZE,
                  function(packageData) {
                    cacheRemotePackage(db, PACKAGE_PATH + PACKAGE_NAME, packageData, {uuid:PACKAGE_UUID}, processPackageData,
                      function(error) {
                        console.error(error);
                        processPackageData(packageData);
                      });
                  }
                  , preloadFallback);
              }
            }
            , preloadFallback);
        }
        , preloadFallback);

      if (Module['setStatus']) Module['setStatus']('Downloading...');

    }
    if (Module['calledRun']) {
      runWithFS();
    } else {
      if (!Module['preRun']) Module['preRun'] = [];
      Module["preRun"].push(runWithFS); // FS is not initialized yet, wait for it
    }

  }
  loadPackage({"package_uuid":"6c02e073-e607-418d-a404-97cb25ac4a6f","remote_package_size":10049582,"files":[{"filename":"/assets/fonts/NotoSansKR-Bold.otf","crunched":0,"start":0,"end":4816044,"audio":false},{"filename":"/assets/fonts/NotoSansKR-Regular.otf","crunched":0,"start":4816044,"end":9460792,"audio":false},{"filename":"/assets/fonts/OFL.txt","crunched":0,"start":9460792,"end":9465298,"audio":false},{"filename":"/conf.lua","crunched":0,"start":9465298,"end":9466496,"audio":false},{"filename":"/data/contracts/contracts.lua","crunched":0,"start":9466496,"end":9473258,"audio":false},{"filename":"/data/customers/customers.lua","crunched":0,"start":9473258,"end":9474236,"audio":false},{"filename":"/data/economy/economy.lua","crunched":0,"start":9474236,"end":9475431,"audio":false},{"filename":"/data/furniture/furniture.lua","crunched":0,"start":9475431,"end":9482089,"audio":false},{"filename":"/data/items/collection.lua","crunched":0,"start":9482089,"end":9483054,"audio":false},{"filename":"/data/items/items.lua","crunched":0,"start":9483054,"end":9497623,"audio":false},{"filename":"/data/localization/en.lua","crunched":0,"start":9497623,"end":9519628,"audio":false},{"filename":"/data/localization/ko.lua","crunched":0,"start":9519628,"end":9544556,"audio":false},{"filename":"/data/rooms/home_player.lua","crunched":0,"start":9544556,"end":9545984,"audio":false},{"filename":"/data/rooms/index.lua","crunched":0,"start":9545984,"end":9546128,"audio":false},{"filename":"/data/rooms/room_juno.lua","crunched":0,"start":9546128,"end":9550408,"audio":false},{"filename":"/data/rooms/studio_mina.lua","crunched":0,"start":9550408,"end":9555327,"audio":false},{"filename":"/data/rooms/studio_seoyeon.lua","crunched":0,"start":9555327,"end":9559206,"audio":false},{"filename":"/data/rooms/templates.lua","crunched":0,"start":9559206,"end":9563998,"audio":false},{"filename":"/data/upgrades/tools.lua","crunched":0,"start":9563998,"end":9565388,"audio":false},{"filename":"/main.lua","crunched":0,"start":9565388,"end":9566435,"audio":false},{"filename":"/src/audio/synth.lua","crunched":0,"start":9566435,"end":9583435,"audio":false},{"filename":"/src/config.lua","crunched":0,"start":9583435,"end":9583990,"audio":false},{"filename":"/src/core/asset_manager.lua","crunched":0,"start":9583990,"end":9588394,"audio":false},{"filename":"/src/core/audio_manager.lua","crunched":0,"start":9588394,"end":9594420,"audio":false},{"filename":"/src/core/camera.lua","crunched":0,"start":9594420,"end":9597634,"audio":false},{"filename":"/src/core/event_bus.lua","crunched":0,"start":9597634,"end":9598215,"audio":false},{"filename":"/src/core/game.lua","crunched":0,"start":9598215,"end":9611479,"audio":false},{"filename":"/src/core/input_manager.lua","crunched":0,"start":9611479,"end":9618311,"audio":false},{"filename":"/src/core/localization.lua","crunched":0,"start":9618311,"end":9619438,"audio":false},{"filename":"/src/core/save_manager.lua","crunched":0,"start":9619438,"end":9623143,"audio":false},{"filename":"/src/core/scene_manager.lua","crunched":0,"start":9623143,"end":9626261,"audio":false},{"filename":"/src/core/settings_manager.lua","crunched":0,"start":9626261,"end":9627579,"audio":false},{"filename":"/src/core/tween.lua","crunched":0,"start":9627579,"end":9628958,"audio":false},{"filename":"/src/core/viewport.lua","crunched":0,"start":9628958,"end":9630231,"audio":false},{"filename":"/src/rendering/furniture_art.lua","crunched":0,"start":9630231,"end":9644807,"audio":false},{"filename":"/src/rendering/iso_draw.lua","crunched":0,"start":9644807,"end":9653076,"audio":false},{"filename":"/src/rendering/iso_furniture.lua","crunched":0,"start":9653076,"end":9668787,"audio":false},{"filename":"/src/rendering/iso_items.lua","crunched":0,"start":9668787,"end":9698142,"audio":false},{"filename":"/src/rendering/iso_room.lua","crunched":0,"start":9698142,"end":9705235,"audio":false},{"filename":"/src/rendering/item_art.lua","crunched":0,"start":9705235,"end":9737974,"audio":false},{"filename":"/src/rendering/item_sprites.lua","crunched":0,"start":9737974,"end":9740818,"audio":false},{"filename":"/src/rendering/painter.lua","crunched":0,"start":9740818,"end":9745837,"audio":false},{"filename":"/src/rendering/palette.lua","crunched":0,"start":9745837,"end":9749947,"audio":false},{"filename":"/src/rendering/room_art.lua","crunched":0,"start":9749947,"end":9755664,"audio":false},{"filename":"/src/rendering/room_renderer.lua","crunched":0,"start":9755664,"end":9772332,"audio":false},{"filename":"/src/rendering/ui_art.lua","crunched":0,"start":9772332,"end":9782017,"audio":false},{"filename":"/src/scenes/board_scene.lua","crunched":0,"start":9782017,"end":9792725,"audio":false},{"filename":"/src/scenes/collection_scene.lua","crunched":0,"start":9792725,"end":9795477,"audio":false},{"filename":"/src/scenes/credits_scene.lua","crunched":0,"start":9795477,"end":9797125,"audio":false},{"filename":"/src/scenes/result_scene.lua","crunched":0,"start":9797125,"end":9805959,"audio":false},{"filename":"/src/scenes/room_scene.lua","crunched":0,"start":9805959,"end":9869037,"audio":false},{"filename":"/src/scenes/shop_scene.lua","crunched":0,"start":9869037,"end":9874625,"audio":false},{"filename":"/src/scenes/title_scene.lua","crunched":0,"start":9874625,"end":9879350,"audio":false},{"filename":"/src/systems/actions.lua","crunched":0,"start":9879350,"end":9887833,"audio":false},{"filename":"/src/systems/collection_system.lua","crunched":0,"start":9887833,"end":9888465,"audio":false},{"filename":"/src/systems/content.lua","crunched":0,"start":9888465,"end":9890041,"audio":false},{"filename":"/src/systems/contract_system.lua","crunched":0,"start":9890041,"end":9896705,"audio":false},{"filename":"/src/systems/hint_system.lua","crunched":0,"start":9896705,"end":9898910,"audio":false},{"filename":"/src/systems/home_system.lua","crunched":0,"start":9898910,"end":9900971,"audio":false},{"filename":"/src/systems/interaction_system.lua","crunched":0,"start":9900971,"end":9903513,"audio":false},{"filename":"/src/systems/objective_system.lua","crunched":0,"start":9903513,"end":9911908,"audio":false},{"filename":"/src/systems/placement_system.lua","crunched":0,"start":9911908,"end":9927414,"audio":false},{"filename":"/src/systems/procedural_generator.lua","crunched":0,"start":9927414,"end":9939492,"audio":false},{"filename":"/src/systems/progression_system.lua","crunched":0,"start":9939492,"end":9942808,"audio":false},{"filename":"/src/systems/puzzle_validator.lua","crunched":0,"start":9942808,"end":9958920,"audio":false},{"filename":"/src/systems/reward_system.lua","crunched":0,"start":9958920,"end":9961534,"audio":false},{"filename":"/src/systems/room_layout.lua","crunched":0,"start":9961534,"end":9969721,"audio":false},{"filename":"/src/systems/tutorial_system.lua","crunched":0,"start":9969721,"end":9972253,"audio":false},{"filename":"/src/systems/undo_redo_system.lua","crunched":0,"start":9972253,"end":9973618,"audio":false},{"filename":"/src/systems/world.lua","crunched":0,"start":9973618,"end":9989973,"audio":false},{"filename":"/src/ui/confirm_overlay.lua","crunched":0,"start":9989973,"end":9991684,"audio":false},{"filename":"/src/ui/objective_panel.lua","crunched":0,"start":9991684,"end":9996479,"audio":false},{"filename":"/src/ui/settings_overlay.lua","crunched":0,"start":9996479,"end":10006773,"audio":false},{"filename":"/src/ui/storage_panel.lua","crunched":0,"start":10006773,"end":10017727,"audio":false},{"filename":"/src/ui/ui.lua","crunched":0,"start":10017727,"end":10027238,"audio":false},{"filename":"/src/utils/bit_fallback.lua","crunched":0,"start":10027238,"end":10028477,"audio":false},{"filename":"/src/utils/grid_utils.lua","crunched":0,"start":10028477,"end":10031193,"audio":false},{"filename":"/src/utils/iso.lua","crunched":0,"start":10031193,"end":10037067,"audio":false},{"filename":"/src/utils/math_utils.lua","crunched":0,"start":10037067,"end":10038369,"audio":false},{"filename":"/src/utils/random_utils.lua","crunched":0,"start":10038369,"end":10040397,"audio":false},{"filename":"/src/utils/serialization.lua","crunched":0,"start":10040397,"end":10047561,"audio":false},{"filename":"/src/utils/table_utils.lua","crunched":0,"start":10047561,"end":10049582,"audio":false}]});

})();
