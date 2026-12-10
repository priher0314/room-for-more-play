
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
  loadPackage({"package_uuid":"c568ed0c-bc5b-4037-bcc4-8bc11ef4f646","remote_package_size":10173143,"files":[{"filename":"/assets/fonts/NotoSansKR-Bold.otf","crunched":0,"start":0,"end":4816044,"audio":false},{"filename":"/assets/fonts/NotoSansKR-Regular.otf","crunched":0,"start":4816044,"end":9460792,"audio":false},{"filename":"/assets/fonts/OFL.txt","crunched":0,"start":9460792,"end":9465298,"audio":false},{"filename":"/conf.lua","crunched":0,"start":9465298,"end":9466496,"audio":false},{"filename":"/data/contracts/contracts.lua","crunched":0,"start":9466496,"end":9478398,"audio":false},{"filename":"/data/contracts/master.lua","crunched":0,"start":9478398,"end":9483795,"audio":false},{"filename":"/data/customers/customers.lua","crunched":0,"start":9483795,"end":9484796,"audio":false},{"filename":"/data/economy/economy.lua","crunched":0,"start":9484796,"end":9485991,"audio":false},{"filename":"/data/furniture/furniture.lua","crunched":0,"start":9485991,"end":9496665,"audio":false},{"filename":"/data/items/collection.lua","crunched":0,"start":9496665,"end":9497630,"audio":false},{"filename":"/data/items/items.lua","crunched":0,"start":9497630,"end":9511836,"audio":false},{"filename":"/data/localization/en.lua","crunched":0,"start":9511836,"end":9538439,"audio":false},{"filename":"/data/localization/ko.lua","crunched":0,"start":9538439,"end":9568504,"audio":false},{"filename":"/data/rooms/home_player.lua","crunched":0,"start":9568504,"end":9570248,"audio":false},{"filename":"/data/rooms/index.lua","crunched":0,"start":9570248,"end":9570410,"audio":false},{"filename":"/data/rooms/master_rooms.lua","crunched":0,"start":9570410,"end":9577227,"audio":false},{"filename":"/data/rooms/room_juno.lua","crunched":0,"start":9577227,"end":9582023,"audio":false},{"filename":"/data/rooms/studio_mina.lua","crunched":0,"start":9582023,"end":9587122,"audio":false},{"filename":"/data/rooms/studio_seoyeon.lua","crunched":0,"start":9587122,"end":9591424,"audio":false},{"filename":"/data/rooms/templates.lua","crunched":0,"start":9591424,"end":9597334,"audio":false},{"filename":"/data/upgrades/tools.lua","crunched":0,"start":9597334,"end":9598724,"audio":false},{"filename":"/main.lua","crunched":0,"start":9598724,"end":9599771,"audio":false},{"filename":"/src/audio/synth.lua","crunched":0,"start":9599771,"end":9617754,"audio":false},{"filename":"/src/config.lua","crunched":0,"start":9617754,"end":9618309,"audio":false},{"filename":"/src/core/asset_manager.lua","crunched":0,"start":9618309,"end":9622713,"audio":false},{"filename":"/src/core/audio_manager.lua","crunched":0,"start":9622713,"end":9628739,"audio":false},{"filename":"/src/core/camera.lua","crunched":0,"start":9628739,"end":9635489,"audio":false},{"filename":"/src/core/event_bus.lua","crunched":0,"start":9635489,"end":9636070,"audio":false},{"filename":"/src/core/game.lua","crunched":0,"start":9636070,"end":9650154,"audio":false},{"filename":"/src/core/input_manager.lua","crunched":0,"start":9650154,"end":9657381,"audio":false},{"filename":"/src/core/localization.lua","crunched":0,"start":9657381,"end":9658508,"audio":false},{"filename":"/src/core/save_manager.lua","crunched":0,"start":9658508,"end":9662213,"audio":false},{"filename":"/src/core/scene_manager.lua","crunched":0,"start":9662213,"end":9665355,"audio":false},{"filename":"/src/core/settings_manager.lua","crunched":0,"start":9665355,"end":9666673,"audio":false},{"filename":"/src/core/tween.lua","crunched":0,"start":9666673,"end":9668052,"audio":false},{"filename":"/src/core/viewport.lua","crunched":0,"start":9668052,"end":9669612,"audio":false},{"filename":"/src/core/web_window.lua","crunched":0,"start":9669612,"end":9671550,"audio":false},{"filename":"/src/rendering/furniture_art.lua","crunched":0,"start":9671550,"end":9686126,"audio":false},{"filename":"/src/rendering/iso_draw.lua","crunched":0,"start":9686126,"end":9694395,"audio":false},{"filename":"/src/rendering/iso_furniture.lua","crunched":0,"start":9694395,"end":9724989,"audio":false},{"filename":"/src/rendering/iso_items.lua","crunched":0,"start":9724989,"end":9756926,"audio":false},{"filename":"/src/rendering/iso_room.lua","crunched":0,"start":9756926,"end":9786727,"audio":false},{"filename":"/src/rendering/item_art.lua","crunched":0,"start":9786727,"end":9818847,"audio":false},{"filename":"/src/rendering/item_sprites.lua","crunched":0,"start":9818847,"end":9821691,"audio":false},{"filename":"/src/rendering/painter.lua","crunched":0,"start":9821691,"end":9826710,"audio":false},{"filename":"/src/rendering/palette.lua","crunched":0,"start":9826710,"end":9830820,"audio":false},{"filename":"/src/rendering/room_art.lua","crunched":0,"start":9830820,"end":9836537,"audio":false},{"filename":"/src/rendering/room_renderer.lua","crunched":0,"start":9836537,"end":9854375,"audio":false},{"filename":"/src/rendering/ui_art.lua","crunched":0,"start":9854375,"end":9864325,"audio":false},{"filename":"/src/scenes/board_scene.lua","crunched":0,"start":9864325,"end":9878699,"audio":false},{"filename":"/src/scenes/collection_scene.lua","crunched":0,"start":9878699,"end":9881625,"audio":false},{"filename":"/src/scenes/credits_scene.lua","crunched":0,"start":9881625,"end":9883273,"audio":false},{"filename":"/src/scenes/result_scene.lua","crunched":0,"start":9883273,"end":9892909,"audio":false},{"filename":"/src/scenes/room_scene.lua","crunched":0,"start":9892909,"end":9969842,"audio":false},{"filename":"/src/scenes/shop_scene.lua","crunched":0,"start":9969842,"end":9975430,"audio":false},{"filename":"/src/scenes/title_scene.lua","crunched":0,"start":9975430,"end":9981151,"audio":false},{"filename":"/src/systems/actions.lua","crunched":0,"start":9981151,"end":9990887,"audio":false},{"filename":"/src/systems/catalog_system.lua","crunched":0,"start":9990887,"end":9994452,"audio":false},{"filename":"/src/systems/collection_system.lua","crunched":0,"start":9994452,"end":9995084,"audio":false},{"filename":"/src/systems/content.lua","crunched":0,"start":9995084,"end":9997385,"audio":false},{"filename":"/src/systems/contract_system.lua","crunched":0,"start":9997385,"end":10004645,"audio":false},{"filename":"/src/systems/hint_system.lua","crunched":0,"start":10004645,"end":10006964,"audio":false},{"filename":"/src/systems/home_system.lua","crunched":0,"start":10006964,"end":10009163,"audio":false},{"filename":"/src/systems/interaction_system.lua","crunched":0,"start":10009163,"end":10011705,"audio":false},{"filename":"/src/systems/master_system.lua","crunched":0,"start":10011705,"end":10016060,"audio":false},{"filename":"/src/systems/objective_system.lua","crunched":0,"start":10016060,"end":10026195,"audio":false},{"filename":"/src/systems/placement_system.lua","crunched":0,"start":10026195,"end":10042030,"audio":false},{"filename":"/src/systems/procedural_generator.lua","crunched":0,"start":10042030,"end":10054182,"audio":false},{"filename":"/src/systems/progression_system.lua","crunched":0,"start":10054182,"end":10057624,"audio":false},{"filename":"/src/systems/puzzle_validator.lua","crunched":0,"start":10057624,"end":10074258,"audio":false},{"filename":"/src/systems/reward_system.lua","crunched":0,"start":10074258,"end":10077050,"audio":false},{"filename":"/src/systems/room_layout.lua","crunched":0,"start":10077050,"end":10085566,"audio":false},{"filename":"/src/systems/tutorial_system.lua","crunched":0,"start":10085566,"end":10088098,"audio":false},{"filename":"/src/systems/undo_redo_system.lua","crunched":0,"start":10088098,"end":10089463,"audio":false},{"filename":"/src/systems/world.lua","crunched":0,"start":10089463,"end":10107659,"audio":false},{"filename":"/src/ui/catalog_overlay.lua","crunched":0,"start":10107659,"end":10113391,"audio":false},{"filename":"/src/ui/confirm_overlay.lua","crunched":0,"start":10113391,"end":10115102,"audio":false},{"filename":"/src/ui/objective_panel.lua","crunched":0,"start":10115102,"end":10119897,"audio":false},{"filename":"/src/ui/settings_overlay.lua","crunched":0,"start":10119897,"end":10130191,"audio":false},{"filename":"/src/ui/storage_panel.lua","crunched":0,"start":10130191,"end":10141288,"audio":false},{"filename":"/src/ui/ui.lua","crunched":0,"start":10141288,"end":10150799,"audio":false},{"filename":"/src/utils/bit_fallback.lua","crunched":0,"start":10150799,"end":10152038,"audio":false},{"filename":"/src/utils/grid_utils.lua","crunched":0,"start":10152038,"end":10154754,"audio":false},{"filename":"/src/utils/iso.lua","crunched":0,"start":10154754,"end":10160628,"audio":false},{"filename":"/src/utils/math_utils.lua","crunched":0,"start":10160628,"end":10161930,"audio":false},{"filename":"/src/utils/random_utils.lua","crunched":0,"start":10161930,"end":10163958,"audio":false},{"filename":"/src/utils/serialization.lua","crunched":0,"start":10163958,"end":10171122,"audio":false},{"filename":"/src/utils/table_utils.lua","crunched":0,"start":10171122,"end":10173143,"audio":false}]});

})();
