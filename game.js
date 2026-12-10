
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
  loadPackage({"package_uuid":"ef39da71-f4a2-447e-8b78-8dd5779db327","remote_package_size":10111614,"files":[{"filename":"/assets/fonts/NotoSansKR-Bold.otf","crunched":0,"start":0,"end":4816044,"audio":false},{"filename":"/assets/fonts/NotoSansKR-Regular.otf","crunched":0,"start":4816044,"end":9460792,"audio":false},{"filename":"/assets/fonts/OFL.txt","crunched":0,"start":9460792,"end":9465298,"audio":false},{"filename":"/conf.lua","crunched":0,"start":9465298,"end":9466496,"audio":false},{"filename":"/data/contracts/contracts.lua","crunched":0,"start":9466496,"end":9473258,"audio":false},{"filename":"/data/contracts/master.lua","crunched":0,"start":9473258,"end":9478655,"audio":false},{"filename":"/data/customers/customers.lua","crunched":0,"start":9478655,"end":9479633,"audio":false},{"filename":"/data/economy/economy.lua","crunched":0,"start":9479633,"end":9480828,"audio":false},{"filename":"/data/furniture/furniture.lua","crunched":0,"start":9480828,"end":9488209,"audio":false},{"filename":"/data/items/collection.lua","crunched":0,"start":9488209,"end":9489174,"audio":false},{"filename":"/data/items/items.lua","crunched":0,"start":9489174,"end":9503743,"audio":false},{"filename":"/data/localization/en.lua","crunched":0,"start":9503743,"end":9528700,"audio":false},{"filename":"/data/localization/ko.lua","crunched":0,"start":9528700,"end":9556987,"audio":false},{"filename":"/data/rooms/home_player.lua","crunched":0,"start":9556987,"end":9558415,"audio":false},{"filename":"/data/rooms/index.lua","crunched":0,"start":9558415,"end":9558577,"audio":false},{"filename":"/data/rooms/master_rooms.lua","crunched":0,"start":9558577,"end":9565222,"audio":false},{"filename":"/data/rooms/room_juno.lua","crunched":0,"start":9565222,"end":9569502,"audio":false},{"filename":"/data/rooms/studio_mina.lua","crunched":0,"start":9569502,"end":9574421,"audio":false},{"filename":"/data/rooms/studio_seoyeon.lua","crunched":0,"start":9574421,"end":9578300,"audio":false},{"filename":"/data/rooms/templates.lua","crunched":0,"start":9578300,"end":9583092,"audio":false},{"filename":"/data/upgrades/tools.lua","crunched":0,"start":9583092,"end":9584482,"audio":false},{"filename":"/main.lua","crunched":0,"start":9584482,"end":9585529,"audio":false},{"filename":"/src/audio/synth.lua","crunched":0,"start":9585529,"end":9602529,"audio":false},{"filename":"/src/config.lua","crunched":0,"start":9602529,"end":9603084,"audio":false},{"filename":"/src/core/asset_manager.lua","crunched":0,"start":9603084,"end":9607488,"audio":false},{"filename":"/src/core/audio_manager.lua","crunched":0,"start":9607488,"end":9613514,"audio":false},{"filename":"/src/core/camera.lua","crunched":0,"start":9613514,"end":9619323,"audio":false},{"filename":"/src/core/event_bus.lua","crunched":0,"start":9619323,"end":9619904,"audio":false},{"filename":"/src/core/game.lua","crunched":0,"start":9619904,"end":9633988,"audio":false},{"filename":"/src/core/input_manager.lua","crunched":0,"start":9633988,"end":9641215,"audio":false},{"filename":"/src/core/localization.lua","crunched":0,"start":9641215,"end":9642342,"audio":false},{"filename":"/src/core/save_manager.lua","crunched":0,"start":9642342,"end":9646047,"audio":false},{"filename":"/src/core/scene_manager.lua","crunched":0,"start":9646047,"end":9649189,"audio":false},{"filename":"/src/core/settings_manager.lua","crunched":0,"start":9649189,"end":9650507,"audio":false},{"filename":"/src/core/tween.lua","crunched":0,"start":9650507,"end":9651886,"audio":false},{"filename":"/src/core/viewport.lua","crunched":0,"start":9651886,"end":9653337,"audio":false},{"filename":"/src/core/web_window.lua","crunched":0,"start":9653337,"end":9654757,"audio":false},{"filename":"/src/rendering/furniture_art.lua","crunched":0,"start":9654757,"end":9669333,"audio":false},{"filename":"/src/rendering/iso_draw.lua","crunched":0,"start":9669333,"end":9677602,"audio":false},{"filename":"/src/rendering/iso_furniture.lua","crunched":0,"start":9677602,"end":9695471,"audio":false},{"filename":"/src/rendering/iso_items.lua","crunched":0,"start":9695471,"end":9724826,"audio":false},{"filename":"/src/rendering/iso_room.lua","crunched":0,"start":9724826,"end":9731919,"audio":false},{"filename":"/src/rendering/item_art.lua","crunched":0,"start":9731919,"end":9764658,"audio":false},{"filename":"/src/rendering/item_sprites.lua","crunched":0,"start":9764658,"end":9767502,"audio":false},{"filename":"/src/rendering/painter.lua","crunched":0,"start":9767502,"end":9772521,"audio":false},{"filename":"/src/rendering/palette.lua","crunched":0,"start":9772521,"end":9776631,"audio":false},{"filename":"/src/rendering/room_art.lua","crunched":0,"start":9776631,"end":9782348,"audio":false},{"filename":"/src/rendering/room_renderer.lua","crunched":0,"start":9782348,"end":9799016,"audio":false},{"filename":"/src/rendering/ui_art.lua","crunched":0,"start":9799016,"end":9808966,"audio":false},{"filename":"/src/scenes/board_scene.lua","crunched":0,"start":9808966,"end":9823340,"audio":false},{"filename":"/src/scenes/collection_scene.lua","crunched":0,"start":9823340,"end":9826266,"audio":false},{"filename":"/src/scenes/credits_scene.lua","crunched":0,"start":9826266,"end":9827914,"audio":false},{"filename":"/src/scenes/result_scene.lua","crunched":0,"start":9827914,"end":9837550,"audio":false},{"filename":"/src/scenes/room_scene.lua","crunched":0,"start":9837550,"end":9910816,"audio":false},{"filename":"/src/scenes/shop_scene.lua","crunched":0,"start":9910816,"end":9916404,"audio":false},{"filename":"/src/scenes/title_scene.lua","crunched":0,"start":9916404,"end":9922125,"audio":false},{"filename":"/src/systems/actions.lua","crunched":0,"start":9922125,"end":9931649,"audio":false},{"filename":"/src/systems/catalog_system.lua","crunched":0,"start":9931649,"end":9935214,"audio":false},{"filename":"/src/systems/collection_system.lua","crunched":0,"start":9935214,"end":9935846,"audio":false},{"filename":"/src/systems/content.lua","crunched":0,"start":9935846,"end":9938147,"audio":false},{"filename":"/src/systems/contract_system.lua","crunched":0,"start":9938147,"end":9944863,"audio":false},{"filename":"/src/systems/hint_system.lua","crunched":0,"start":9944863,"end":9947182,"audio":false},{"filename":"/src/systems/home_system.lua","crunched":0,"start":9947182,"end":9949364,"audio":false},{"filename":"/src/systems/interaction_system.lua","crunched":0,"start":9949364,"end":9951906,"audio":false},{"filename":"/src/systems/master_system.lua","crunched":0,"start":9951906,"end":9956261,"audio":false},{"filename":"/src/systems/objective_system.lua","crunched":0,"start":9956261,"end":9966357,"audio":false},{"filename":"/src/systems/placement_system.lua","crunched":0,"start":9966357,"end":9982192,"audio":false},{"filename":"/src/systems/procedural_generator.lua","crunched":0,"start":9982192,"end":9994270,"audio":false},{"filename":"/src/systems/progression_system.lua","crunched":0,"start":9994270,"end":9997712,"audio":false},{"filename":"/src/systems/puzzle_validator.lua","crunched":0,"start":9997712,"end":10014863,"audio":false},{"filename":"/src/systems/reward_system.lua","crunched":0,"start":10014863,"end":10017655,"audio":false},{"filename":"/src/systems/room_layout.lua","crunched":0,"start":10017655,"end":10025878,"audio":false},{"filename":"/src/systems/tutorial_system.lua","crunched":0,"start":10025878,"end":10028410,"audio":false},{"filename":"/src/systems/undo_redo_system.lua","crunched":0,"start":10028410,"end":10029775,"audio":false},{"filename":"/src/systems/world.lua","crunched":0,"start":10029775,"end":10046130,"audio":false},{"filename":"/src/ui/catalog_overlay.lua","crunched":0,"start":10046130,"end":10051862,"audio":false},{"filename":"/src/ui/confirm_overlay.lua","crunched":0,"start":10051862,"end":10053573,"audio":false},{"filename":"/src/ui/objective_panel.lua","crunched":0,"start":10053573,"end":10058368,"audio":false},{"filename":"/src/ui/settings_overlay.lua","crunched":0,"start":10058368,"end":10068662,"audio":false},{"filename":"/src/ui/storage_panel.lua","crunched":0,"start":10068662,"end":10079759,"audio":false},{"filename":"/src/ui/ui.lua","crunched":0,"start":10079759,"end":10089270,"audio":false},{"filename":"/src/utils/bit_fallback.lua","crunched":0,"start":10089270,"end":10090509,"audio":false},{"filename":"/src/utils/grid_utils.lua","crunched":0,"start":10090509,"end":10093225,"audio":false},{"filename":"/src/utils/iso.lua","crunched":0,"start":10093225,"end":10099099,"audio":false},{"filename":"/src/utils/math_utils.lua","crunched":0,"start":10099099,"end":10100401,"audio":false},{"filename":"/src/utils/random_utils.lua","crunched":0,"start":10100401,"end":10102429,"audio":false},{"filename":"/src/utils/serialization.lua","crunched":0,"start":10102429,"end":10109593,"audio":false},{"filename":"/src/utils/table_utils.lua","crunched":0,"start":10109593,"end":10111614,"audio":false}]});

})();
